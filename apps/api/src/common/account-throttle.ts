import type { ExecutionContext } from '@nestjs/common';
import { normalizeEmail } from '@estudeai/shared-types';

/** Tentativas por e-mail na janela, somando todos os IPs (V6). */
export const ACCOUNT_THROTTLE = { limit: 10, ttl: 15 * 60 * 1000 } as const;

function emailOf(request: { body?: unknown }): string | null {
  const email = (request.body as { email?: unknown } | undefined)?.email;
  return typeof email === 'string' && email.length <= 254
    ? normalizeEmail(email)
    : null;
}

/**
 * Throttler `account`: só vale para requisições com `email` no corpo (login e
 * cadastro) e conta por e-mail, não por IP. Força bruta distribuída em vários
 * IPs contra uma conta esbarra aqui; o limite por IP (`default`) segue valendo
 * para quem testa muitas contas de um lugar só.
 */
export const accountThrottler = {
  name: 'account',
  ...ACCOUNT_THROTTLE,
  skipIf: (context: ExecutionContext) =>
    emailOf(context.switchToHttp().getRequest<{ body?: unknown }>()) === null,
  getTracker: (request: Record<string, unknown>) =>
    `account:${emailOf(request) ?? ''}`,
};
