import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, Repository } from 'typeorm';
import { createHash, randomBytes } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { normalizeEmail } from '@estudeai/shared-types';
import type { EmailContent } from '../notifications/email-templates';
import { Mailer } from '../notifications/mailer';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { EmailToken, EmailTokenPurpose } from './entities/email-token.entity';
import { confirmEmail, existingAccountEmail, signupEmail } from './auth-emails';
import { passwordProblem } from './password-policy';

export const BCRYPT_COST = 12;
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
/** Teto de e-mails do mesmo tipo para o mesmo endereço por hora (anti-spam). */
const MAX_EMAILS_PER_HOUR = 3;

export function hashEmailToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * V2/V10 — o cadastro só vale depois que o dono da caixa de e-mail prova que
 * ela é dele. A resposta do cadastro é a mesma para e-mail novo e para e-mail
 * que já tem conta: quem não lê aquela caixa não descobre nada.
 */
@Injectable()
export class EmailVerificationService {
  private readonly logger = new Logger(EmailVerificationService.name);

  constructor(
    @InjectRepository(EmailToken)
    private readonly tokens: Repository<EmailToken>,
    private readonly users: UsersService,
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  private webUrl(path: string): string {
    const origin =
      this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
    return `${origin}${path}`;
  }

  /** Cadastro: grava o pedido pendente e manda o link (ou o aviso de conta). */
  async requestSignup(rawEmail: string, password: string): Promise<void> {
    const email = normalizeEmail(rawEmail);
    const problem = passwordProblem(password, email);
    if (problem) throw new BadRequestException(problem);

    // O hash sai em todo caminho: o tempo de resposta não revela se o e-mail
    // já tem conta.
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    await this.tokens.delete({ email, expiresAt: LessThan(new Date()) });

    if (await this.users.findByEmail(email)) {
      // Um aviso por hora basta; o resto sai em silêncio, com a mesma resposta.
      if ((await this.sentInLastHour(email, 'notice')) > 0) return;
      await this.save('notice', email, { ttlMs: HOUR_MS });
      this.dispatch(email, existingAccountEmail(this.webUrl('/login')));
      return;
    }

    if ((await this.sentInLastHour(email, 'signup')) >= MAX_EMAILS_PER_HOUR)
      return;
    const token = await this.save('signup', email, { passwordHash });
    this.dispatch(
      email,
      signupEmail(this.webUrl(`/verificar-email?token=${token}`)),
    );
  }

  /**
   * Abertura do link do cadastro. A senha digitada tem de bater com a do
   * pedido: um link que chegou por engano (cadastro feito por outra pessoa
   * com este e-mail) não cria conta com a senha dela.
   */
  async confirmSignup(rawToken: string, password: string): Promise<User> {
    const row = await this.tokens.findOne({
      where: { tokenHash: hashEmailToken(rawToken), purpose: 'signup' },
    });
    if (!row?.passwordHash || row.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'Este link é inválido ou já venceu. Faça o cadastro de novo.',
      );
    }
    if (!(await bcrypt.compare(password, row.passwordHash))) {
      throw new UnauthorizedException(
        'A senha não confere com a do cadastro deste link.',
      );
    }

    if (await this.users.findByEmail(row.email)) {
      await this.tokens.delete({ email: row.email, purpose: 'signup' });
      throw new ConflictException(
        'Este e-mail já tem conta. Entre com sua senha ou com o Google.',
      );
    }
    let user: User;
    try {
      user = await this.users.createVerified(row.email, row.passwordHash);
    } catch (error) {
      // Dois links do mesmo e-mail abertos juntos: o índice único decide.
      if ((error as { code?: string }).code === '23505') {
        throw new ConflictException(
          'Este e-mail já tem conta. Entre com sua senha ou com o Google.',
        );
      }
      throw error;
    }
    await this.tokens.delete({ email: row.email, purpose: 'signup' });
    return user;
  }

  /** Conta antiga, sem e-mail confirmado: manda o link para a pessoa logada. */
  async requestConfirmation(userId: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user || user.emailVerifiedAt) return;
    if (
      (await this.sentInLastHour(user.email, 'confirm')) >= MAX_EMAILS_PER_HOUR
    )
      return;
    const token = await this.save('confirm', user.email, { userId: user.id });
    await this.send(
      user.email,
      confirmEmail(this.webUrl(`/conta/confirmar-email?token=${token}`)),
    );
  }

  /** O link só confirma a conta de quem está logado e pediu. */
  async confirmEmail(userId: string, rawToken: string): Promise<void> {
    const row = await this.tokens.findOne({
      where: { tokenHash: hashEmailToken(rawToken), purpose: 'confirm' },
    });
    if (
      !row ||
      row.userId !== userId ||
      row.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        'Este link é inválido, venceu ou é de outra conta. Peça outro na tela da conta.',
      );
    }
    const user = await this.users.findById(userId);
    // O e-mail mudou depois do pedido: o link prova a caixa antiga, não a atual.
    if (!user || user.email !== row.email) {
      throw new BadRequestException(
        'Este link é de um e-mail que não é mais o da conta.',
      );
    }
    await this.users.markEmailVerified(userId);
    await this.tokens.delete({ userId, purpose: 'confirm' });
  }

  private sentInLastHour(
    email: string,
    purpose: EmailTokenPurpose,
  ): Promise<number> {
    return this.tokens.count({
      where: {
        email,
        purpose,
        createdAt: MoreThan(new Date(Date.now() - HOUR_MS)),
      },
    });
  }

  /** Grava o pedido e devolve o token bruto (só o hash fica no banco). */
  private async save(
    purpose: EmailTokenPurpose,
    email: string,
    extra: { passwordHash?: string; userId?: string; ttlMs?: number } = {},
  ): Promise<string> {
    const raw = randomBytes(32).toString('base64url');
    await this.tokens.save(
      this.tokens.create({
        purpose,
        email,
        userId: extra.userId ?? null,
        passwordHash: extra.passwordHash ?? null,
        tokenHash: hashEmailToken(raw),
        expiresAt: new Date(Date.now() + (extra.ttlMs ?? TOKEN_TTL_MS)),
      }),
    );
    return raw;
  }

  /**
   * Envio em segundo plano no cadastro: esperar o provedor só num dos caminhos
   * (e-mail novo × já cadastrado) deixaria a diferença visível no tempo.
   */
  private dispatch(to: string, content: EmailContent): void {
    void this.mailer.send({ to, ...content }).catch((error: unknown) => {
      this.logger.error(`Falha ao enviar e-mail de cadastro: ${String(error)}`);
    });
  }

  private async send(to: string, content: EmailContent): Promise<void> {
    try {
      await this.mailer.send({ to, ...content });
    } catch (error) {
      this.logger.error(`Falha ao enviar e-mail de conta: ${String(error)}`);
      throw new ServiceUnavailableException(
        'Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos.',
      );
    }
  }
}
