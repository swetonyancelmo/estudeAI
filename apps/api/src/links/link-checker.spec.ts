import {
  checkLink,
  classifyWeb,
  classifyYoutube,
  linkKind,
  mapWithConcurrency,
  type FetchLike,
} from './link-checker';

/** `fetch` falso: responde pelo método + URL; o resto é 404. */
function fakeFetch(routes: Record<string, number | Error>) {
  const calls: string[] = [];
  const impl: FetchLike = (url, init) => {
    const key = `${init.method} ${url}`;
    calls.push(key);
    const answer = routes[key] ?? 404;
    return answer instanceof Error
      ? Promise.reject(answer)
      : Promise.resolve({ status: answer });
  };
  return { impl, calls };
}

const oembed = (url: string) =>
  `GET https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;

describe('linkKind', () => {
  it.each([
    ['https://www.youtube.com/watch?v=abcdefghijk', 'youtube'],
    ['https://youtu.be/abcdefghijk', 'youtube'],
    ['https://m.youtube.com/playlist?list=PL1', 'youtube'],
    ['https://www.vim.org/docs.php', 'web'],
    ['não é url', 'web'],
  ])('%s → %s', (url, kind) => expect(linkKind(url)).toBe(kind));
});

describe('classificação', () => {
  it('YouTube: 200 e 401 existem; 400/403/404 são removidos; resto é inconclusivo', () => {
    expect(classifyYoutube(200).status).toBe('ok');
    expect(classifyYoutube(401)).toMatchObject({
      status: 'ok',
      reason: expect.stringContaining('incorporação') as string,
    });
    for (const code of [400, 403, 404])
      expect(classifyYoutube(code).status).toBe('broken');
    expect(classifyYoutube(500).status).toBe('unknown');
  });

  it('web: só 404/410 quebram; bloqueio de robô e 5xx ficam para revisão', () => {
    expect(classifyWeb(200).status).toBe('ok');
    expect(classifyWeb(301).status).toBe('ok');
    expect(classifyWeb(404).status).toBe('broken');
    expect(classifyWeb(410).status).toBe('broken');
    for (const code of [401, 403, 429, 500, 503])
      expect(classifyWeb(code).status).toBe('unknown');
  });
});

describe('checkLink', () => {
  it('vídeo do YouTube é verificado pelo oEmbed', async () => {
    const url = 'https://www.youtube.com/watch?v=removido000';
    const { impl, calls } = fakeFetch({ [oembed(url)]: 404 });
    await expect(checkLink(url, impl)).resolves.toMatchObject({
      status: 'broken',
      httpStatus: 404,
    });
    expect(calls).toEqual([oembed(url)]);
  });

  it('página web: HEAD basta quando responde', async () => {
    const { impl, calls } = fakeFetch({ 'HEAD https://react.dev/learn': 200 });
    await expect(
      checkLink('https://react.dev/learn', impl),
    ).resolves.toMatchObject({ status: 'ok' });
    expect(calls).toEqual(['HEAD https://react.dev/learn']);
  });

  it('HEAD recusado (405) cai para GET', async () => {
    const { impl } = fakeFetch({
      'HEAD https://x.dev/a': 405,
      'GET https://x.dev/a': 200,
    });
    await expect(checkLink('https://x.dev/a', impl)).resolves.toMatchObject({
      status: 'ok',
    });
  });

  it('página removida (404) é quebrada', async () => {
    const { impl } = fakeFetch({ 'HEAD https://x.dev/sumiu': 404 });
    await expect(checkLink('https://x.dev/sumiu', impl)).resolves.toMatchObject(
      { status: 'broken' },
    );
  });

  it('erro de rede nunca marca quebrado', async () => {
    const { impl } = fakeFetch({
      'HEAD https://x.dev/a': new Error('ECONNRESET'),
    });
    await expect(checkLink('https://x.dev/a', impl)).resolves.toMatchObject({
      status: 'unknown',
      httpStatus: null,
      reason: expect.stringContaining('ECONNRESET') as string,
    });
  });
});

describe('mapWithConcurrency', () => {
  it('mantém a ordem e respeita o limite', async () => {
    let running = 0;
    let peak = 0;
    const result = await mapWithConcurrency([1, 2, 3, 4, 5], 2, async (n) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
      return n * 10;
    });
    expect(result).toEqual([10, 20, 30, 40, 50]);
    expect(peak).toBe(2);
  });
});
