import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EmailContent } from './email-templates';

export interface OutgoingEmail extends EmailContent {
  to: string;
  /** Cabeçalhos extras (List-Unsubscribe). */
  headers?: Record<string, string>;
  /** Idempotência também no provedor (Resend aceita Idempotency-Key). */
  idempotencyKey?: string;
}

/**
 * Envio de e-mail. Provedor: Resend (plano gratuito de 3.000 e-mails/mês,
 * API HTTP, sem SDK). Sem `RESEND_API_KEY`, nada sai da máquina: o e-mail é
 * gravado em `EMAIL_OUTBOX_DIR` (padrão `.outbox`) para conferência — é o modo
 * de desenvolvimento e de teste.
 */
@Injectable()
export class Mailer {
  private readonly logger = new Logger(Mailer.name);

  constructor(private readonly config: ConfigService) {}

  get mode(): 'resend' | 'outbox' {
    return this.config.get<string>('RESEND_API_KEY') ? 'resend' : 'outbox';
  }

  async send(email: OutgoingEmail): Promise<{ id: string }> {
    const from =
      this.config.get<string>('EMAIL_FROM') ??
      'estudeAI <onboarding@resend.dev>';
    if (this.mode === 'outbox') return this.writeOutbox(from, email);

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
