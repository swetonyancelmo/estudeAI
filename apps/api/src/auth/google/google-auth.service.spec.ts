import { GoogleAuthService } from './google-auth.service';
import type { User } from '../../users/entities/user.entity';

const buildUser = (over: Partial<User> = {}): User => ({
  id: 'user-1',
  email: 'dev@estude.ai',
  passwordHash: 'hash',
  googleId: null,
  emailVerifiedAt: null,
  sessionVersion: 0,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  refreshTokens: [],
  ...over,
});

const profile = {
  googleId: 'google-123',
  email: 'dev@estude.ai',
  emailVerified: true,
};

describe('GoogleAuthService', () => {
  const users = {
    findByGoogleId: jest.fn(),
    findByEmailIgnoringCase: jest.fn(),
    createFromGoogle: jest.fn(),
    linkGoogle: jest.fn(),
  };
  const auth = { login: jest.fn() };
  const events = { track: jest.fn() };
  const service = new GoogleAuthService(
    users as never,
    auth as never,
    events as never,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    auth.login.mockResolvedValue('sessao');
  });

  it('conta nova: cria sem senha, registra o cadastro e abre sessão', async () => {
    const created = buildUser({ passwordHash: null, googleId: 'google-123' });
    users.findByGoogleId.mockResolvedValue(null);
    users.findByEmailIgnoringCase.mockResolvedValue(null);
    users.createFromGoogle.mockResolvedValue(created);

    await expect(service.signIn(profile)).resolves.toBe('sessao');

    expect(users.createFromGoogle).toHaveBeenCalledWith(
      'dev@estude.ai',
      'google-123',
    );
    expect(events.track).toHaveBeenCalledWith('signup', {
      userId: 'user-1',
      dedupeKey: 'user-1',
    });
    expect(auth.login).toHaveBeenCalledWith(created);
  });

  it('conta nova guarda o e-mail em minúsculas', async () => {
    users.findByGoogleId.mockResolvedValue(null);
    users.findByEmailIgnoringCase.mockResolvedValue(null);
    users.createFromGoogle.mockResolvedValue(buildUser());

    await service.signIn({ ...profile, email: 'Dev@Estude.AI' });

    expect(users.createFromGoogle).toHaveBeenCalledWith(
      'dev@estude.ai',
      'google-123',
    );
  });

  it('conta existente com senha: vincula antes de abrir a sessão', async () => {
    const existing = buildUser();
    const linked = buildUser({
      passwordHash: null,
      googleId: 'google-123',
      sessionVersion: 1,
    });
    users.findByGoogleId.mockResolvedValue(null);
    users.findByEmailIgnoringCase.mockResolvedValue(existing);
    users.linkGoogle.mockResolvedValue(linked);

    await service.signIn(profile);

    expect(users.linkGoogle).toHaveBeenCalledWith('user-1', 'google-123');
    // A sessão sai da conta já vinculada (versão nova), nunca da leitura antiga.
    expect(auth.login).toHaveBeenCalledWith(linked);
    expect(users.createFromGoogle).not.toHaveBeenCalled();
    expect(events.track).not.toHaveBeenCalled();
  });

  it('conta já vinculada: entra sem mexer em senha nem sessões', async () => {
    const user = buildUser({ passwordHash: null, googleId: 'google-123' });
    users.findByGoogleId.mockResolvedValue(user);

    await service.signIn(profile);

    expect(users.linkGoogle).not.toHaveBeenCalled();
    expect(users.createFromGoogle).not.toHaveBeenCalled();
    expect(auth.login).toHaveBeenCalledWith(user);
  });

  it('e-mail não verificado: recusa sem consultar nem alterar contas', async () => {
    await expect(
      service.signIn({ ...profile, emailVerified: false }),
    ).rejects.toMatchObject({ code: 'google-email' });

    expect(users.findByEmailIgnoringCase).not.toHaveBeenCalled();
    expect(users.linkGoogle).not.toHaveBeenCalled();
    expect(users.createFromGoogle).not.toHaveBeenCalled();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('e-mail ligado a outra conta Google: recusa', async () => {
    users.findByGoogleId.mockResolvedValue(null);
    users.findByEmailIgnoringCase.mockResolvedValue(
      buildUser({ googleId: 'outro-google' }),
    );

    await expect(service.signIn(profile)).rejects.toMatchObject({
      code: 'google-conta',
    });
    expect(users.linkGoogle).not.toHaveBeenCalled();
    expect(auth.login).not.toHaveBeenCalled();
  });
});
