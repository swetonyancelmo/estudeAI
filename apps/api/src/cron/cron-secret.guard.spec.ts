import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CronSecretGuard, secretMatches } from './cron-secret.guard';
import { AdminGuard, adminEmails } from '../admin/admin.guard';

function context(request: object): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('CronSecretGuard', () => {
  const guard = (secret?: string) =>
    new CronSecretGuard({ get: () => secret } as unknown as ConfigService);
  const request = (header?: string) => ({ header: () => header });

  it('aceita o segredo certo', () => {
    expect(
      guard('s3cr3t-longo').canActivate(context(request('s3cr3t-longo'))),
    ).toBe(true);
  });

  it('recusa segredo errado, ausente, ou rota sem segredo configurado', () => {
    expect(() =>
      guard('s3cr3t').canActivate(context(request('outro'))),
    ).toThrow(UnauthorizedException);
    expect(() =>
      guard('s3cr3t').canActivate(context(request(undefined))),
    ).toThrow(UnauthorizedException);
    expect(() => guard(undefined).canActivate(context(request('')))).toThrow(
      UnauthorizedException,
    );
    expect(secretMatches(undefined, undefined)).toBe(false);
  });
});

describe('AdminGuard', () => {
  const guard = (emails?: string) =>
    new AdminGuard({ get: () => emails } as unknown as ConfigService);

  it('só e-mails da lista, sem diferença de caixa', () => {
    const ok = context({
      user: { id: '1', email: 'Dono@Site.dev', emailVerified: true },
    });
    expect(guard(' dono@site.dev , outra@x.dev').canActivate(ok)).toBe(true);
    expect(() => guard('outra@x.dev').canActivate(ok)).toThrow(
      'Área restrita.',
    );
  });

  it('sem ADMIN_EMAILS, ninguém entra', () => {
    expect(adminEmails(undefined).size).toBe(0);
    expect(() =>
      guard(undefined).canActivate(
        context({ user: { id: '1', email: 'a@b.c' } }),
      ),
    ).toThrow();
  });
});
