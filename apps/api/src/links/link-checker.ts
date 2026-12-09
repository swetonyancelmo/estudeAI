/**
 * Verificação de UMA URL, sem banco (testável com um `fetch` falso).
 *
 *  - YouTube (vídeo ou playlist): oEmbed, sem chave e sem cota. 200 = existe;
 *    401 = existe, mas o dono bloqueou a incorporação (a tela já oferece
 *    "Assistir no YouTube"); 400/403/404 = removido, privado ou inexistente.
 *  - Demais: HEAD e, se o servidor não aceitar HEAD, GET. 2xx/3xx = ok;
 *    404/410 = quebrado.
 *
 * Só uma resposta CONCLUSIVA marca o link como quebrado. 401/403/429, 5xx e
 * erro de rede dizem mais sobre o servidor (ou o bloqueio de robôs) do que
 * sobre o link: viram "unknown", para revisão humana, e o link continua
 * aparecendo para o usuário.
 */

export type LinkKind = 'youtube' | 'web';
export type LinkStatus = 'ok' | 'broken' | 'unknown';

export interface LinkVerdict {
  status: LinkStatus;
  httpStatus: number | null;
  reason: string | null;
}

export type FetchLike = (
  url: string,
  init: {
    method: string;
    redirect: 'follow';
    signal: AbortSignal;
    headers: Record<string, string>;
  },
) => Promise<{ status: number }>;

const USER_AGENT =
  'Mozilla/5.0 (compatible; estudeAI-link-checker/1.0; +https://estude-ai-ten.vercel.app)';

export function linkKind(url: string): LinkKind {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^m\./, '');
    return host === 'youtube.com' || host === 'youtu.be' ? 'youtube' : 'web';
  } catch {
    return 'web';
  }
}

export function classifyYoutube(status: number): LinkVerdict {
  if (status === 200) return { status: 'ok', httpStatus: status, reason: null };
  if (status === 401) {
    return {
      status: 'ok',
      httpStatus: status,
      reason: 'incorporação bloqueada pelo dono',
    };
  }
  if ([400, 403, 404].includes(status)) {
    return {
      status: 'broken',
      httpStatus: status,
      reason: 'vídeo removido, privado ou inexistente',
    };
  }
  return {
    status: 'unknown',
    httpStatus: status,
    reason: `oEmbed respondeu ${status}`,
  };
}

export function classifyWeb(status: number): LinkVerdict {
  if (status >= 200 && status < 400)
    return { status: 'ok', httpStatus: status, reason: null };
  if (status === 404 || status === 410) {
    return {
      status: 'broken',
      httpStatus: status,
      reason: `página respondeu ${status}`,
    };
  }
  return {
    status: 'unknown',
    httpStatus: status,
    reason: `página respondeu ${status}`,
  };
}

export async function checkLink(
  url: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
  timeoutMs = 10_000,
): Promise<LinkVerdict> {
  const call = (target: string, method: string) =>
    fetchImpl(target, {
      method,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'user-agent': USER_AGENT,
        'accept-language': 'pt-BR,pt;q=0.9,en;q=0.8',
      },
    });

  try {
    if (linkKind(url) === 'youtube') {
      const oembed = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
      return classifyYoutube((await call(oembed, 'GET')).status);
    }
    const head = await call(url, 'HEAD');
    // HEAD recusado (405/501) ou bloqueado (403) não é veredito: tenta GET.
    if ([403, 405, 501].includes(head.status)) {
      return classifyWeb((await call(url, 'GET')).status);
    }
    return classifyWeb(head.status);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      status: 'unknown',
      httpStatus: null,
      reason: `falha de rede: ${reason}`.slice(0, 200),
    };
  }
}

/** Roda `worker` sobre `items` com no máximo `limit` em paralelo. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function lane() {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, lane),
  );
  return results;
}
