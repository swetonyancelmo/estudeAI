import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

/**
 * V9 — o cookie de refresh é `SameSite=None` em produção (web e API em
 * domínios diferentes), então o navegador o manda até num POST disparado por
 * outro site. Aqui só passa POST que venha do próprio web: o navegador sempre
 * manda `Origin` em POST, e um site de fora não consegue falsificá-lo.
 *
 * Sem `Origin` (curl, testes, servidor) a requisição segue: ela não carrega o
 * cookie de ninguém por acidente. `Sec-Fetch-Site: cross-site` sem `Origin`
 * também é recusado, por garantia.
 */
export function isAllowedOrigin(
  method: string,
  origin: string | undefined,
  fetchSite: string | undefined,
  webOrigin: string,
): boolean {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  if (origin) return origin === webOrigin;
  return fetchSite !== 'cross-site';
}

@Injectable()
export class SameOriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const webOrigin =
      this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
    if (
      !isAllowedOrigin(
        request.method,
        request.header('origin'),
        request.header('sec-fetch-site'),
        webOrigin,
      )
    ) {
      throw new ForbiddenException('Origem não permitida.');
    }
    return true;
  }
}
