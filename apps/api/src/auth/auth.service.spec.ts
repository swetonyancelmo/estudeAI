import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { AuthService, REFRESH_REUSE_GRACE_MS } from './auth.service';
import { UsersService } from '../users/users.service';
import { RefreshToken } from './entities/refresh-token.entity';
import { User } from '../users/entities/user.entity';

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<Pick<UsersService, 'findByEmail' | 'findById'>>;
  let jwt: { signAsync: jest.Mock };
  let refreshRepo: {
    findOne: jest.Mock;
    delete: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    query: jest.Mock;
    count: jest.Mock;
  };

  const buildUser = (over: Partial<User> = {}): User => ({
    id: 'user-1',
    email: 'dev@estude.ai',
    passwordHash: 'hash',
    googleId: null,
    emailVerifiedAt: null,
    sessionVersion: 0,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    refreshTokens: [],
    ...over,
  });

  /** Linha devolvida pelo UPDATE ... RETURNING da rotação. */
  const rotated = (over: Record<string, unknown> = {}) => [
    [
      {
        userId: 'user-1',
        familyId: 'fam-1',
        sessionVersion: 0,
        expiresAt: new Date(Date.now() + 60_000),
        ...over,
      },
    ],
    1,
  ];

  beforeEach(async () => {
    usersService = { findByEmail: jest.fn(), findById: jest.fn() };
    jwt = { signAsync: jest.fn().mockResolvedValue('access.jwt') };
    refreshRepo = {
      findOne: jest.fn(),
      delete: jest.fn().mockResolvedValue(undefined),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve(v)),
      query: jest.fn().mockResolvedValue([[], 0]),
      count: jest.fn().mockResolvedValue(0),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwt },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('7') },
        },
        { provide: getRepositoryToken(RefreshToken), useValue: refreshRepo },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  describe('sessão', () => {
    it('o access token leva a versão da sessão (V5) e abre família nova', async () => {
      const session = await service.login(buildUser({ sessionVersion: 3 }));
      expect(jwt.signAsync).toHaveBeenCalledWith({
        sub: 'user-1',
        email: 'dev@estude.ai',
        sv: 3,
      });
      expect(refreshRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionVersion: 3,
          familyId: expect.any(String),
        }),
      );
      expect(session.response.user.emailVerified).toBe(false);
    });

    it('cada login abre uma família diferente', async () => {
      await service.login(buildUser());
      await service.login(buildUser());
      const [a, b] = refreshRepo.save.mock.calls.map(
        ([row]: [{ familyId: string }]) => row.familyId,
      );
      expect(a).not.toBe(b);
    });
  });

  describe('validateUser', () => {
    it('retorna o usuário quando a senha confere', async () => {
      const passwordHash = await bcrypt.hash('supersecret', 4);
      usersService.findByEmail.mockResolvedValue(buildUser({ passwordHash }));
      const result = await service.validateUser('dev@estude.ai', 'supersecret');
      expect(result?.id).toBe('user-1');
    });

    it('retorna null quando a senha não confere', async () => {
      const passwordHash = await bcrypt.hash('supersecret', 4);
      usersService.findByEmail.mockResolvedValue(buildUser({ passwordHash }));
      await expect(
        service.validateUser('dev@estude.ai', 'errada'),
      ).resolves.toBeNull();
    });

    it('conta sem senha (Google) falha como senha errada', async () => {
      usersService.findByEmail.mockResolvedValue(
        buildUser({ passwordHash: null, googleId: 'google-123' }),
      );
      await expect(
        service.validateUser('dev@estude.ai', 'qualquer'),
      ).resolves.toBeNull();
    });

    it('retorna null quando o usuário não existe', async () => {
      usersService.findByEmail.mockResolvedValue(null);
      await expect(
        service.validateUser('nao@existe.ai', 'x'),
      ).resolves.toBeNull();
    });
  });

  describe('refresh (V4)', () => {
    it('rotaciona de forma atômica e continua a mesma família', async () => {
      refreshRepo.query.mockResolvedValueOnce(rotated());
      usersService.findById.mockResolvedValue(buildUser());

      const session = await service.refresh('raw-token');

      expect(refreshRepo.query.mock.calls[0][1]).toEqual([sha256('raw-token')]);
      expect(refreshRepo.query.mock.calls[0][0]).toContain(
        'revoked_at IS NULL',
      );
      expect(refreshRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ familyId: 'fam-1' }),
      );
      expect(session.refreshToken).not.toBe('raw-token');
    });

    it('rejeita token emitido antes do vínculo com o Google', async () => {
      refreshRepo.query.mockResolvedValueOnce(rotated({ sessionVersion: 0 }));
      usersService.findById.mockResolvedValue(buildUser({ sessionVersion: 1 }));
      await expect(service.refresh('raw-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshRepo.save).not.toHaveBeenCalled();
    });

    it('rejeita token expirado', async () => {
      refreshRepo.query.mockResolvedValueOnce(
        rotated({ expiresAt: new Date(Date.now() - 1000) }),
      );
      await expect(service.refresh('raw-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshRepo.save).not.toHaveBeenCalled();
    });

    it('rejeita token que nunca existiu', async () => {
      refreshRepo.findOne.mockResolvedValue(null);
      await expect(service.refresh('desconhecido')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshRepo.save).not.toHaveBeenCalled();
    });

    it('duas abas juntas: o perdedor da corrida ainda recebe sessão', async () => {
      refreshRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        familyId: 'fam-1',
        sessionVersion: 0,
        revokedAt: new Date(Date.now() - 2_000),
        expiresAt: new Date(Date.now() + 60_000),
      });
      refreshRepo.count.mockResolvedValue(1);
      usersService.findById.mockResolvedValue(buildUser());

      await expect(service.refresh('raw-token')).resolves.toMatchObject({
        refreshToken: expect.any(String),
      });
      expect(refreshRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ familyId: 'fam-1' }),
      );
    });

    it('reuso fora da janela derruba a família inteira', async () => {
      refreshRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        familyId: 'fam-1',
        sessionVersion: 0,
        revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS - 1_000),
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(service.refresh('raw-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      const [sql, params] = refreshRepo.query.mock.calls[1];
      expect(sql).toContain('family_id = $1');
      expect(params).toEqual(['fam-1']);
      expect(refreshRepo.save).not.toHaveBeenCalled();
    });

    it('token de sessão encerrada (logout) não volta nem dentro da janela', async () => {
      refreshRepo.findOne.mockResolvedValue({
        userId: 'user-1',
        familyId: 'fam-1',
        sessionVersion: 0,
        revokedAt: new Date(Date.now() - 1_000),
        expiresAt: new Date(Date.now() + 60_000),
      });
      refreshRepo.count.mockResolvedValue(0);

      await expect(service.refresh('raw-token')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('encerra a família do token', async () => {
      refreshRepo.findOne.mockResolvedValue({ familyId: 'fam-9' });
      await service.logout('raw-token');
      expect(refreshRepo.findOne).toHaveBeenCalledWith({
        where: { tokenHash: sha256('raw-token') },
      });
      expect(refreshRepo.query).toHaveBeenCalledWith(
        expect.stringContaining('family_id = $1'),
        ['fam-9'],
      );
    });

    it('é idempotente quando não há token', async () => {
      await service.logout(undefined);
      expect(refreshRepo.findOne).not.toHaveBeenCalled();
    });
  });
});
