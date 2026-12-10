import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import {
  EmailVerificationService,
  hashEmailToken,
} from './email-verification.service';

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('EmailVerificationService (V2/V10)', () => {
  let tokens: Record<string, jest.Mock>;
  let users: Record<string, jest.Mock>;
  let mailer: { send: jest.Mock };
  let service: EmailVerificationService;

  beforeEach(() => {
    tokens = {
      delete: jest.fn().mockResolvedValue(undefined),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((v) => v),
      save: jest.fn((v) => Promise.resolve(v)),
      findOne: jest.fn(),
    };
    users = {
      findByEmail: jest.fn().mockResolvedValue(null),
      findById: jest.fn(),
      createVerified: jest.fn(),
      markEmailVerified: jest.fn(),
    };
    mailer = { send: jest.fn().mockResolvedValue({ id: 'x' }) };
    service = new EmailVerificationService(
      tokens as never,
      users as never,
      mailer as never,
      { get: () => 'https://web.test' } as never,
    );
  });

  describe('requestSignup', () => {
    it('e-mail novo: guarda o pedido com a senha em hash e manda o link', async () => {
      await service.requestSignup(' Nova@Pessoa.com ', 'trilha-de-estudo-42');
      await flush();

      const row = tokens.save.mock.calls[0][0];
      expect(row).toMatchObject({
        purpose: 'signup',
        email: 'nova@pessoa.com',
      });
      await expect(
        bcrypt.compare('trilha-de-estudo-42', row.passwordHash),
      ).resolves.toBe(true);
      expect(users.createVerified).not.toHaveBeenCalled();
      expect(mailer.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'nova@pessoa.com',
          text: expect.stringContaining(
            'https://web.test/verificar-email?token=',
          ),
        }),
      );
    });

    it('e-mail que já tem conta: só avisa o dono, sem criar pedido de cadastro', async () => {
      users.findByEmail.mockResolvedValue({ id: 'u1' });
      await service.requestSignup('ja@tem.com', 'trilha-de-estudo-42');
      await flush();

      expect(tokens.save).toHaveBeenCalledWith(
        expect.objectContaining({ purpose: 'notice' }),
      );
      expect(mailer.send).toHaveBeenCalledWith(
        expect.objectContaining({ subject: 'Você já tem conta no estudeAI' }),
      );
    });

    it('o aviso de conta existente sai no máximo uma vez por hora', async () => {
      users.findByEmail.mockResolvedValue({ id: 'u1' });
      tokens.count.mockResolvedValue(1);
      await service.requestSignup('ja@tem.com', 'trilha-de-estudo-42');
      await flush();
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('mais de 3 links por hora para o mesmo e-mail: para de mandar', async () => {
      tokens.count.mockResolvedValue(3);
      await service.requestSignup('nova@pessoa.com', 'trilha-de-estudo-42');
      await flush();
      expect(tokens.save).not.toHaveBeenCalled();
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('senha comum é recusada antes de qualquer coisa (V13)', async () => {
      await expect(
        service.requestSignup('nova@pessoa.com', 'password1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(tokens.save).not.toHaveBeenCalled();
    });

    it('falha do provedor de e-mail não muda a resposta', async () => {
      mailer.send.mockRejectedValue(new Error('caiu'));
      await expect(
        service.requestSignup('nova@pessoa.com', 'trilha-de-estudo-42'),
      ).resolves.toBeUndefined();
      await flush();
    });
  });

  describe('confirmSignup', () => {
    const pending = async (over: Record<string, unknown> = {}) => ({
      purpose: 'signup',
      email: 'nova@pessoa.com',
      passwordHash: await bcrypt.hash('trilha-de-estudo-42', 4),
      expiresAt: new Date(Date.now() + 60_000),
      ...over,
    });

    it('link + senha certa: cria a conta confirmada e limpa os pedidos', async () => {
      const row = await pending();
      tokens.findOne.mockResolvedValue(row);
      users.createVerified.mockResolvedValue({ id: 'u-novo' });

      await expect(
        service.confirmSignup('tok', 'trilha-de-estudo-42'),
      ).resolves.toEqual({ id: 'u-novo' });
      expect(tokens.findOne).toHaveBeenCalledWith({
        where: { tokenHash: hashEmailToken('tok'), purpose: 'signup' },
      });
      expect(users.createVerified).toHaveBeenCalledWith(
        'nova@pessoa.com',
        row.passwordHash,
      );
      expect(tokens.delete).toHaveBeenCalledWith({
        email: 'nova@pessoa.com',
        purpose: 'signup',
      });
    });

    it('senha diferente da do cadastro: não cria conta', async () => {
      tokens.findOne.mockResolvedValue(await pending());
      await expect(
        service.confirmSignup('tok', 'outra-senha-qualquer'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(users.createVerified).not.toHaveBeenCalled();
    });

    it('link vencido ou desconhecido', async () => {
      tokens.findOne.mockResolvedValueOnce(
        await pending({ expiresAt: new Date(Date.now() - 1) }),
      );
      await expect(
        service.confirmSignup('tok', 'trilha-de-estudo-42'),
      ).rejects.toBeInstanceOf(BadRequestException);
      tokens.findOne.mockResolvedValueOnce(null);
      await expect(
        service.confirmSignup('tok', 'trilha-de-estudo-42'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('conta criada nesse meio-tempo (ex.: pelo Google): 409', async () => {
      tokens.findOne.mockResolvedValue(await pending());
      users.findByEmail.mockResolvedValue({ id: 'u1' });
      await expect(
        service.confirmSignup('tok', 'trilha-de-estudo-42'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(users.createVerified).not.toHaveBeenCalled();
    });
  });

  describe('confirmação de conta antiga', () => {
    it('manda o link só para quem ainda não confirmou', async () => {
      users.findById.mockResolvedValue({
        id: 'u1',
        email: 'velha@conta.com',
        emailVerifiedAt: null,
      });
      await service.requestConfirmation('u1');
      expect(mailer.send).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'velha@conta.com',
          text: expect.stringContaining('/conta/confirmar-email?token='),
        }),
      );

      mailer.send.mockClear();
      users.findById.mockResolvedValue({
        id: 'u1',
        emailVerifiedAt: new Date(),
      });
      await service.requestConfirmation('u1');
      expect(mailer.send).not.toHaveBeenCalled();
    });

    it('o link só confirma a conta que o pediu', async () => {
      tokens.findOne.mockResolvedValue({
        purpose: 'confirm',
        userId: 'outro',
        email: 'velha@conta.com',
        expiresAt: new Date(Date.now() + 60_000),
      });
      await expect(service.confirmEmail('u1', 'tok')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(users.markEmailVerified).not.toHaveBeenCalled();
    });

    it('link válido da própria conta confirma', async () => {
      tokens.findOne.mockResolvedValue({
        purpose: 'confirm',
        userId: 'u1',
        email: 'velha@conta.com',
        expiresAt: new Date(Date.now() + 60_000),
      });
      users.findById.mockResolvedValue({ id: 'u1', email: 'velha@conta.com' });
      await service.confirmEmail('u1', 'tok');
      expect(users.markEmailVerified).toHaveBeenCalledWith('u1');
    });
  });
});
