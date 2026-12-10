import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { AdminGuard } from './admin.guard';

function contextWith(user: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

describe('AdminGuard (V1)', () => {
  const guard = new AdminGuard({
    get: () => 'admin@estude.ai',
  } as never);

  it('admin com e-mail confirmado entra', () => {
    expect(
      guard.canActivate(
        contextWith({ id: '1', email: 'admin@estude.ai', emailVerified: true }),
      ),
    ).toBe(true);
  });

  it('mesmo e-mail sem confirmação não entra', () => {
    expect(() =>
      guard.canActivate(
        contextWith({
          id: '2',
          email: 'admin@estude.ai',
          emailVerified: false,
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('e-mail fora da lista não entra', () => {
    expect(() =>
      guard.canActivate(
        contextWith({ id: '3', email: 'outro@estude.ai', emailVerified: true }),
      ),
    ).toThrow(ForbiddenException);
  });
});
