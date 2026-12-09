import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

/** Compara em tempo constante; tamanhos diferentes já são recusa. */
export function secretMatches(
  given: string | undefined,
  expected: string | undefined,
): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Rotas de tarefa agendada: chamadas pelo agendador (GitHub Actions), nunca
 * pelo navegador. Exigem o header `x-cron-secret` igual a `CRON_SECRET`. Sem
 * o segredo configurado, as rotas ficam fechadas.
 */
@Injectable()
export class CronSecretGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const given = request.header('x-cron-secret');
    if (!secretMatches(given, this.config.get<string>('CRON_SECRET'))) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
