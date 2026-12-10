import type { ExecutionContext } from '@nestjs/common';
import { accountThrottler } from './account-throttle';

const ctx = (body: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  }) as unknown as ExecutionContext;

describe('accountThrottler (V6)', () => {
  it('conta por e-mail normalizado, não por IP', () => {
    expect(
      accountThrottler.getTracker({ body: { email: ' Dev@X.com ' } }),
    ).toBe('account:dev@x.com');
  });

  it('só vale para requisições com e-mail no corpo', () => {
    expect(accountThrottler.skipIf(ctx({ email: 'a@b.c' }))).toBe(false);
    expect(accountThrottler.skipIf(ctx({}))).toBe(true);
    expect(accountThrottler.skipIf(ctx(undefined))).toBe(true);
  });
});
