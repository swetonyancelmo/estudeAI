"use client";

import { useEffect } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

/**
 * C4 — "link de compartilhamento aberto". Roda no navegador (robôs de busca
 * quase nunca executam JS) e não manda nada além do slug: sem cookie, sem
 * identificação de quem abriu.
 */
export function ShareViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `estudeai:viewed:${slug}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void fetch(`${API_URL}/public/roadmaps/${encodeURIComponent(slug)}/view`, {
      method: "POST",
      keepalive: true,
    }).catch(() => undefined);
  }, [slug]);
  return null;
}
