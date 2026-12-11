import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EmailContent } from './email-templates';

export interface OutgoingEmail extends EmailContent {
  to: string;
  /** Cabeçalhos extras (List-Unsubscribe). */
  headers?: Record<string, string>;
  /**
   * Idempotência no provedor. Só a API HTTP do Resend aceita; no SMTP não
   * existe equivalente (a idempotência dos lembretes já vem do banco).
   */
  idempotencyKey?: string;
}

export type MailTransportMode = 'smtp' | 'resend' | 'outbox';

const MODES: readonly MailTransportMode[] = ['smtp', 'resend', 'outbox'];

/**
 * Envio de e-mail, com três transportes:
 *
 * - `smtp` (padrão quando há `SMTP_HOST`): Nodemailer. Serve para Gmail com
 *   senha de app, Brevo, Resend via SMTP etc. Atenção: o plano grátis do
 *   Render bloqueia as portas SMTP (25/465/587); lá, use `resend`.
 * - `resend`: API HTTP do Resend (porta 443), que passa por esse bloqueio.
 * - `outbox`: nada sai da máquina; o e-mail vira arquivo em
 *   `EMAIL_OUTBOX_DIR` (padrão `.outbox`). Modo de desenvolvimento e teste.
 *
 * `EMAIL_TRANSPORT` escolhe explicitamente; sem ela, vale a primeira
 * configuração encontrada nessa ordem.
 */
@Injectable()
export class Mailer implements OnModuleInit {
  private readonly logger = new Logger(Mailer.name);
  private transporter?: Transporter;

  constructor(private readonly config: ConfigService) {}

  get mode(): MailTransportMode {
    const explicit = this.config.get<string>('EMAIL_TRANSPORT')?.trim();
    if (explicit) {
      if ((MODES as readonly string[]).includes(explicit)) {
        return explicit as MailTransportMode;
      }
      throw new Error(
        `EMAIL_TRANSPORT inválido: "${explicit}". Use ${MODES.join(', ')}.`,
      );
    }
    if (this.config.get<string>('SMTP_HOST')) return 'smtp';
    if (this.config.get<string>('RESEND_API_KEY')) return 'resend';
    return 'outbox';
  }

  /** Falha cedo com configuração incompleta e avisa quando nada é enviado. */
  onModuleInit(): void {
    const mode = this.mode;
    if (mode === 'smtp' && !this.config.get<string>('SMTP_HOST')) {
      throw new Error('EMAIL_TRANSPORT=smtp exige SMTP_HOST.');
    }
    if (mode === 'resend' && !this.config.get<string>('RESEND_API_KEY')) {
      throw new Error('EMAIL_TRANSPORT=resend exige RESEND_API_KEY.');
    }
    if (mode === 'outbox' && process.env.NODE_ENV === 'production') {
      this.logger.warn(
        'Nenhum transporte de e-mail configurado em produção: os e-mails (inclusive a confirmação de cadastro) ficam só no disco.',
      );
    } else {
      this.logger.log(`Transporte de e-mail: ${mode}`);
    }
  }

  async send(email: OutgoingEmail): Promise<{ id: string }> {
    const mode = this.mode;
    const from =
      this.config.get<string>('EMAIL_FROM') ?? this.defaultFrom(mode);
    switch (mode) {
      case 'smtp':
        return this.sendSmtp(from, email);
      case 'resend':
        return this.sendResend(from, email);
      case 'outbox':
        return this.writeOutbox(from, email);
    }
  }

  /**
   * Remetente quando EMAIL_FROM falta. No SMTP é a própria conta (o Gmail
   * troca qualquer outro remetente pelo usuário autenticado).
   */
  private defaultFrom(mode: MailTransportMode): string {
    if (mode === 'resend') return 'estudeAI <onboarding@resend.dev>';
    const user = this.config.get<string>('SMTP_USER');
    return user ? `estudeAI <${user}>` : 'estudeAI <nao-responda@localhost>';
  }

  private smtp(): Transporter {
    if (this.transporter) return this.transporter;
    const port = Number(this.config.get<string>('SMTP_PORT') ?? 587);
    const secureEnv = this.config.get<string>('SMTP_SECURE');
    const user = this.config.get<string>('SMTP_USER');
    this.transporter = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port,
      // 465 = TLS direto; 587 = STARTTLS obrigatório. Outras portas (ex.:
      // Mailpit local na 1025) seguem sem exigir TLS.
      secure: secureEnv ? secureEnv === 'true' : port === 465,
      requireTLS: port === 587,
      auth: user
        ? { user, pass: this.config.get<string>('SMTP_PASS') ?? '' }
        : undefined,
      // Porta bloqueada (Render grátis) falha em segundos, não em minutos.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    return this.transporter;
  }

  private async sendSmtp(
    from: string,
    email: OutgoingEmail,
  ): Promise<{ id: string }> {
    const info = (await this.smtp().sendMail({
      from,
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: email.headers,
    })) as { messageId?: string };
    return { id: info.messageId ?? 'smtp' };
  }

  private async sendResend(
    from: string,
    email: OutgoingEmail,
  ): Promise<{ id: string }> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(15_000),
      headers: {
        authorization: `Bearer ${this.config.get<string>('RESEND_API_KEY')}`,
        'content-type': 'application/json',
        ...(email.idempotencyKey
          ? { 'idempotency-key': email.idempotencyKey }
          : {}),
      },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: email.headers,
      }),
    });
    if (!response.ok) {
      throw new Error(
        `Resend respondeu ${response.status}: ${(await response.text()).slice(0, 200)}`,
      );
    }
    const data = (await response.json()) as { id?: string };
    return { id: data.id ?? 'resend' };
  }

  private writeOutbox(from: string, email: OutgoingEmail): { id: string } {
    const dir = this.config.get<string>('EMAIL_OUTBOX_DIR') ?? '.outbox';
    mkdirSync(dir, { recursive: true });
    const id = `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    writeFileSync(join(dir, `${id}.html`), email.html);
    writeFileSync(
      join(dir, `${id}.json`),
      JSON.stringify(
        {
          from,
          to: email.to,
          subject: email.subject,
          headers: email.headers,
          text: email.text,
        },
        null,
        2,
      ),
    );
    this.logger.log(
      `E-mail gravado na caixa de saída local: ${join(dir, id)}.html`,
    );
    return { id };
  }
}
