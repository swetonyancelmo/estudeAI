import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, Request } from 'express';

export const STATE_COOKIE = 'estudeai_oauth_state';
const STATE_COOKIE_PATH = '/api/v1/auth/google';
const STATE_TTL_MS = 10 * 60 * 1000;

/**
 * Proteção contra CSRF no OAuth sem sessão de servidor: o `state` vai para o
 * Google e fica num cookie do mesmo navegador; no callback os dois têm de bater.
 * A assinatura dos métodos é a que o passport-oauth2 espera.
 */
export class GoogleStateStore {
  constructor(private readonly secure: boolean) {}

  store(
    req: Request,
    callback: (err: Error | null, state?: string) => void,
  ): void {
    const state = randomBytes(32).toString('hex');
    req.res!.cookie(STATE_COOKIE, state, {
      ...this.options(),
      maxAge: STATE_TTL_MS,
    });
    callback(null, state);
  }

  verify(
    req: Request,
    state: string | undefined,
    callback: (err: Error | null, ok: boolean) => void,
  ): void {
    const expected = (req.cookies as Record<string, string>)?.[STATE_COOKIE];
    req.res!.clearCookie(STATE_COOKIE, this.options());
    callback(null, matches(expected, state));
  }

  // Lax basta: o retorno do Google é uma navegação GET de topo.
  private options(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'lax',
      path: STATE_COOKIE_PATH,
    };
  }
}

function matches(expected: string | undefined, received: unknown): boolean {
  if (!expected || typeof received !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}
