import {
  CanActivate,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { isGoogleConfigured } from './google.strategy';

@Injectable()
export class GoogleEnabledGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(): boolean {
    if (!isGoogleConfigured(this.config)) {
      throw new NotFoundException();
    }
    return true;
  }
}

/**
 * O callback é uma navegação do navegador: em vez de responder 401 em JSON,
 * deixa `req.user` nulo e o controller redireciona para o login com o motivo.
 */
@Injectable()
export class GoogleAuthGuard extends AuthGuard('google') {
  private readonly logger = new Logger(GoogleAuthGuard.name);

  handleRequest<T>(err: unknown, user: T | false): T {
    if (err) {
      this.logger.warn(
        `Falha no OAuth do Google: ${err instanceof Error ? err.message : 'erro desconhecido'}`,
      );
    }
    return (err ? null : user || null) as T;
  }
}
