import {
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Repository } from 'typeorm';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import type { AuthResponse, UserDto } from '@estudeai/shared-types';
import { EventsService } from '../events/events.service';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import type { JwtPayload } from './strategies/jwt.strategy';

import { BCRYPT_COST } from './email-verification.service';

const REFRESH_TOKEN_BYTES = 32;
/**
 * Duas abas recarregando juntas mandam o mesmo refresh token quase ao mesmo
 * tempo: a segunda chega depois da rotação. Dentro desta janela, e só se a
 * família ainda estiver viva, isso é corrida normal e não roubo.
 */
export const REFRESH_REUSE_GRACE_MS = 30_000;

/** Rotação atômica: só a requisição que revoga a linha emite o próximo token. */
const ROTATE_SQL = `
  UPDATE refresh_tokens SET revoked_at = now()
   WHERE token_hash = $1 AND revoked_at IS NULL
  RETURNING user_id AS "userId", family_id AS "familyId",
            session_version AS "sessionVersion", expires_at AS "expiresAt"`;

const REVOKE_FAMILY_SQL = `
  UPDATE refresh_tokens SET revoked_at = now()
   WHERE family_id = $1 AND revoked_at IS NULL`;

interface RotatedRow {
  userId: string;
  familyId: string;
  sessionVersion: number;
  expiresAt: Date;
}

/** No Postgres, `query` de UPDATE devolve [linhas, contagem]. */
function rowsOf<T>(result: unknown): T[] {
  if (Array.isArray(result) && Array.isArray(result[0]))
    return result[0] as T[];
  return (result ?? []) as T[];
}
/**
 * Hash de um valor que ninguém conhece, para conta sem senha gastar o mesmo
 * tempo de bcrypt que uma senha errada.
 */
const NO_PASSWORD_HASH = bcrypt.hashSync(
  randomBytes(32).toString('hex'),
  BCRYPT_COST,
);

/**
 * Resultado de qualquer operação que emite sessão. O `refreshToken` é o valor
 * bruto (texto puro) que o controller coloca no cookie httpOnly — nunca vai no body.
 */
export interface IssuedSession {
  response: AuthResponse;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    /** C4 — opcional só para os testes de unidade. */
    @Optional() private readonly events?: EventsService,
  ) {}

  /** Conta recém-criada pelo link do cadastro: registra e abre a sessão. */
  async signupSession(user: User): Promise<IssuedSession> {
    await this.events?.track('signup', {
      userId: user.id,
      dedupeKey: user.id,
    });
    return this.issueSession(user);
  }

  /** Usado pela LocalStrategy. Retorna o usuário quando as credenciais batem. */
  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.usersService.findByEmail(email);
    const matches = await bcrypt.compare(
      password,
      user?.passwordHash ?? NO_PASSWORD_HASH,
    );
    return matches && user?.passwordHash ? user : null;
  }

  /** Login: o usuário já foi validado (LocalStrategy ou Google). */
  login(user: User): Promise<IssuedSession> {
    return this.issueSession(user);
  }

  /**
   * Rotação (V4): revoga o token do cookie e emite o próximo na mesma
   * família. Um token já revogado que volta fora da janela de corrida é sinal
   * de que alguém copiou o cookie: a família inteira cai.
   */
  async refresh(rawToken: string): Promise<IssuedSession> {
    const tokenHash = this.hashToken(rawToken);
    const [rotated] = rowsOf<RotatedRow>(
      await this.refreshTokens.query(ROTATE_SQL, [tokenHash]),
    );
    if (rotated) return this.continueFamily(rotated);

    const old = await this.refreshTokens.findOne({ where: { tokenHash } });
    if (!old?.revokedAt) {
      throw new UnauthorizedException('Refresh token inválido.');
    }
    const withinGrace =
      Date.now() - old.revokedAt.getTime() <= REFRESH_REUSE_GRACE_MS;
    if (withinGrace && (await this.familyAlive(old.familyId))) {
      return this.continueFamily(old);
    }
    await this.refreshTokens.query(REVOKE_FAMILY_SQL, [old.familyId]);
    this.logger.warn(
      `Reuso de refresh token revogado: família ${old.familyId} encerrada.`,
    );
    throw new UnauthorizedException('Sessão encerrada por segurança.');
  }

  private async continueFamily(row: RotatedRow): Promise<IssuedSession> {
    if (new Date(row.expiresAt).getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token expirado.');
    }
    const user = await this.usersService.findById(row.userId);
    // Cobre a sessão gravada por uma requisição que corria durante o vínculo.
    if (!user || row.sessionVersion !== user.sessionVersion) {
      throw new UnauthorizedException('Sessão encerrada.');
    }
    return this.issueSession(user, row.familyId);
  }

  private async familyAlive(familyId: string): Promise<boolean> {
    return (
      (await this.refreshTokens.count({
        where: { familyId, revokedAt: IsNull() },
      })) > 0
    );
  }

  /** Logout: encerra a família do token atual (idempotente). */
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) {
      return;
    }
    const record = await this.refreshTokens.findOne({
      where: { tokenHash: this.hashToken(rawToken) },
    });
    if (record) {
      await this.refreshTokens.query(REVOKE_FAMILY_SQL, [record.familyId]);
    }
  }

  private async issueSession(
    user: User,
    familyId: string = randomUUID(),
  ): Promise<IssuedSession> {
    // `sv` (V5): o access token cai junto quando a versão da sessão sobe.
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      sv: user.sessionVersion,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    // C4 — cadastro, login e cada abertura do app (refresh) marcam o dia ativo.
    await this.events?.activeDay(user.id);

    const rawToken = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const expiresAt = this.refreshExpiry();

    await this.pruneExpired(user.id);
    await this.refreshTokens.save(
      this.refreshTokens.create({
        tokenHash: this.hashToken(rawToken),
        userId: user.id,
        familyId,
        sessionVersion: user.sessionVersion,
        expiresAt,
      }),
    );

    return {
      response: { accessToken, user: toUserDto(user) },
      refreshToken: rawToken,
      refreshTokenExpiresAt: expiresAt,
    };
  }

  /** SHA-256 é suficiente: o token é de alta entropia (não é senha) e permite lookup indexado. */
  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private refreshExpiry(): Date {
    const days = Number(this.config.get<string>('REFRESH_TTL_DAYS', '7'));
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  private pruneExpired(userId: string): Promise<unknown> {
    return this.refreshTokens.delete({
      userId,
      expiresAt: LessThan(new Date()),
    });
  }
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    emailVerified: user.emailVerifiedAt != null,
  };
}
