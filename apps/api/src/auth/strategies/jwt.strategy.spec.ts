import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy.validate (V5)', () => {
  const users = { findById: jest.fn() };
  const strategy = new JwtStrategy(
    { getOrThrow: () => 'segredo-de-teste' } as never,
    users as never,
  );
  const user = {
    id: 'u1',
    email: 'dev@estude.ai',
    sessionVersion: 2,
    emailVerifiedAt: new Date(),
  };

  beforeEach(() => users.findById.mockResolvedValue(user));

  it('aceita token da versão atual da sessão', async () => {
    await expect(
      strategy.validate({ sub: 'u1', email: 'dev@estude.ai', sv: 2 }),
    ).resolves.toEqual({
      id: 'u1',
      email: 'dev@estude.ai',
      emailVerified: true,
    });
  });

  it('recusa token emitido antes de a sessão ser encerrada', async () => {
    await expect(
      strategy.validate({ sub: 'u1', email: 'dev@estude.ai', sv: 1 }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('recusa token de conta apagada', async () => {
    users.findById.mockResolvedValue(null);
    await expect(
      strategy.validate({ sub: 'u1', email: 'dev@estude.ai', sv: 2 }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
