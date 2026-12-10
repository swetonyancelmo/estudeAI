import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import type { IssuedSession } from './auth.service';

export const REFRESH_COOKIE = 'estudeai_rt';
/** Escopo do cookie: só é enviado para as rotas de auth sob o prefixo global api/v1. */
const REFRESH_COOKIE_PATH = '/api/v1/auth';

function baseOptions(config: ConfigService): CookieOptions {
  const isProd = config.get<string>('NODE_ENV') === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: REFRESH_COOKIE_PATH,
  };
}

export function setRefreshCookie(
  res: Response,
  session: IssuedSession,
  config: ConfigService,
): void {
  res.cookie(REFRESH_COOKIE, session.refreshToken, {
    ...baseOptions(config),
    expires: session.refreshTokenExpiresAt,
  });
}

export function clearRefreshCookie(res: Response, config: ConfigService): void {
  res.clearCookie(REFRESH_COOKIE, baseOptions(config));
}
