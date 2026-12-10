import type { Request } from 'express';
import { GoogleStateStore, STATE_COOKIE } from './google-state.store';

describe('GoogleStateStore', () => {
  const store = new GoogleStateStore(false);

  function begin() {
    const cookie = jest.fn();
    let state = '';
    store.store({ res: { cookie } } as unknown as Request, (_err, value) => {
      state = value as string;
    });
    return { cookie, state };
  }

  function check(cookieValue: string | undefined, state: string | undefined) {
    const clearCookie = jest.fn();
    let ok = false;
    store.verify(
      {
        cookies: cookieValue ? { [STATE_COOKIE]: cookieValue } : {},
        res: { clearCookie },
      } as unknown as Request,
      state,
      (_err, result) => {
        ok = result;
      },
    );
    return { ok, clearCookie };
  }

  it('grava o state num cookie httpOnly e manda o mesmo valor ao Google', () => {
    const { cookie, state } = begin();
    expect(state).toHaveLength(64);
    expect(cookie).toHaveBeenCalledWith(
      STATE_COOKIE,
      state,
      expect.objectContaining({ httpOnly: true, sameSite: 'lax' }),
    );
  });

  it('aceita quando o state volta igual ao cookie e apaga o cookie', () => {
    const result = check('abc', 'abc');
    expect(result.ok).toBe(true);
    expect(result.clearCookie).toHaveBeenCalled();
  });

  it.each([
    ['sem cookie (callback aberto em outro navegador)', undefined, 'abc'],
    ['sem state na URL', 'abc', undefined],
    ['state diferente', 'abc', 'abd'],
    ['state de outro tamanho', 'abc', 'abcdef'],
  ])('recusa: %s', (_nome, cookieValue, state) => {
    expect(check(cookieValue, state).ok).toBe(false);
  });
});
