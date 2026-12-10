import type { Request, Response } from 'express';
import { GoogleController } from './google.controller';
import { GoogleAuthError } from './google-auth.service';

const WEB = 'https://web.exemplo';

describe('GoogleController.callback', () => {
  const google = { signIn: jest.fn() };
  const config = {
    get: jest.fn((key: string) => (key === 'WEB_ORIGIN' ? WEB : undefined)),
  };
  const controller = new GoogleController(google as never, config as never);
  const profile = {
    googleId: 'g',
    email: 'dev@estude.ai',
    emailVerified: true,
  };

  function call(user: unknown, query: Record<string, string> = {}) {
    const res = { cookie: jest.fn(), redirect: jest.fn() };
    return controller
      .callback({ user, query } as unknown as Request, res as never as Response)
      .then(() => res);
  }

  beforeEach(() => google.signIn.mockReset());

  it('sucesso: grava o cookie de refresh e manda para a tela de chegada', async () => {
    google.signIn.mockResolvedValue({
      refreshToken: 'rt',
      refreshTokenExpiresAt: new Date(),
      response: {},
    });
    const res = await call(profile);
    expect(res.cookie).toHaveBeenCalledWith(
      'estudeai_rt',
      'rt',
      expect.objectContaining({ httpOnly: true }),
    );
    expect(res.redirect).toHaveBeenCalledWith(`${WEB}/auth/google/done`);
  });

  it('cancelamento: volta ao login sem abrir sessão', async () => {
    const res = await call(null, { error: 'access_denied' });
    expect(google.signIn).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(
      `${WEB}/login?erro=google-cancelado`,
    );
  });

  it('e-mail não verificado: volta ao login com o motivo', async () => {
    google.signIn.mockRejectedValue(new GoogleAuthError('google-email'));
    const res = await call(profile);
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(`${WEB}/login?erro=google-email`);
  });

  it('state inválido ou falha na troca do código: erro genérico', async () => {
    const res = await call(null);
    expect(res.redirect).toHaveBeenCalledWith(
      `${WEB}/login?erro=google-falhou`,
    );
  });

  it('erro inesperado não vaza detalhe para a URL', async () => {
    google.signIn.mockRejectedValue(new Error('conexão com o banco caiu'));
    const res = await call(profile);
    expect(res.redirect).toHaveBeenCalledWith(
      `${WEB}/login?erro=google-falhou`,
    );
  });
});
