import { Controller, Get, Logger, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { GoogleAuthErrorCode } from '@estudeai/shared-types';
import { setRefreshCookie } from '../refresh-cookie';
import {
  GoogleAuthError,
  GoogleAuthService,
  GoogleProfile,
} from './google-auth.service';
import { GoogleAuthGuard, GoogleEnabledGuard } from './google.guards';

@Controller('auth/google')
export class GoogleController {
  private readonly logger = new Logger(GoogleController.name);

  constructor(
    private readonly google: GoogleAuthService,
    private readonly config: ConfigService,
  ) {}

  /** O guard redireciona para a tela do Google; o corpo nunca roda. */
  @Throttle({ default: { limit: 20, ttl: 900000 } })
  @Get()
  @UseGuards(GoogleEnabledGuard, GoogleAuthGuard)
  start(): void {}

  /**
   * Volta do Google. Grava o mesmo cookie de refresh do login por senha e manda
   * o navegador ao site, que troca o cookie por um access token. Nenhum token
   * passa pela URL.
   */
  @Throttle({ default: { limit: 20, ttl: 900000 } })
  @Get('callback')
  @UseGuards(GoogleEnabledGuard, GoogleAuthGuard)
  async callback(@Req() req: Request, @Res() res: Response): Promise<void> {
    const web =
      this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
    const fail = (code: GoogleAuthErrorCode) =>
      res.redirect(`${web}/login?erro=${code}`);

    const profile = req.user as GoogleProfile | null;
    if (!profile) {
      return fail(
        req.query.error === 'access_denied'
          ? 'google-cancelado'
          : 'google-falhou',
      );
    }

    try {
      const session = await this.google.signIn(profile);
      setRefreshCookie(res, session, this.config);
      res.redirect(`${web}/auth/google/done`);
    } catch (error) {
      if (error instanceof GoogleAuthError) {
        return fail(error.code);
      }
      this.logger.error(
        'Erro ao entrar com Google',
        error instanceof Error ? error.stack : undefined,
      );
      fail('google-falhou');
    }
  }
}
