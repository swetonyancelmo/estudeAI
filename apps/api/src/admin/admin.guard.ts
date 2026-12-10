import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';

/** E-mails de `ADMIN_EMAILS` (separados por vírgula), sem caixa nem espaços. */
export function adminEmails(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * Só administradores (lista fechada no env). Vem DEPOIS do JwtAuthGuard: o
 * usuário já está autenticado; aqui só se decide se ele pode ver o interno.
 * Sem `ADMIN_EMAILS` configurado, ninguém entra.
 *
 * O e-mail tem de estar CONFIRMADO (V1): sem isso, quem cadastrasse o e-mail
 * do admin antes dele (ou uma variação de maiúsculas) entraria aqui.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest<Request>().user as
      AuthenticatedUser | undefined;
    const allowed = adminEmails(this.config.get<string>('ADMIN_EMAILS'));
    if (
      !user ||
      !user.emailVerified ||
      !allowed.has(user.email.toLowerCase())
    ) {
      throw new ForbiddenException('Área restrita.');
    }
    return true;
  }
}
