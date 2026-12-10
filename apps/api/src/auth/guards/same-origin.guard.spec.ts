import { isAllowedOrigin } from './same-origin.guard';

const WEB = 'https://estude.ai';

describe('isAllowedOrigin (V9)', () => {
  it('POST do próprio site passa', () => {
    expect(isAllowedOrigin('POST', WEB, 'same-site', WEB)).toBe(true);
  });

  it('POST de outro site é recusado', () => {
    expect(
      isAllowedOrigin('POST', 'https://mal.example', 'cross-site', WEB),
    ).toBe(false);
  });

  it('sem Origin mas marcado como cross-site é recusado', () => {
    expect(isAllowedOrigin('POST', undefined, 'cross-site', WEB)).toBe(false);
  });

  it('sem Origin nem Sec-Fetch (curl, servidor) passa', () => {
    expect(isAllowedOrigin('POST', undefined, undefined, WEB)).toBe(true);
  });

  it('GET não é afetado', () => {
    expect(
      isAllowedOrigin('GET', 'https://mal.example', 'cross-site', WEB),
    ).toBe(true);
  });
});
