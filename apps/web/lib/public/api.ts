import { cache } from "react";
import type {
  PublicAchievementDto,
  PublicRoadmapDto,
  PublicSitemapEntryDto,
  TargetArea,
} from "@estudeai/shared-types";

/** Lado servidor: as páginas públicas buscam direto na API, sem axios/sessão. */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

/**
 * Roadmap publicado, ou `null` (privado, despublicado ou inexistente: a API
 * responde o mesmo 404 para os três). `cache` divide a busca entre o
 * generateMetadata e a página (na mesma requisição).
 *
 * Sem cache de dados de propósito: com `revalidate`, o Next guardava a página
 * antiga e não a trocava quando a API passava a responder 404, então um
 * roadmap despublicado continuava no ar. Privacidade vence o custo de uma
 * chamada à API por visita.
 */
export const fetchPublicRoadmap = cache(
  async (slug: string): Promise<PublicRoadmapDto | null> => {
    const response = await fetch(
      `${API_URL}/public/roadmaps/${encodeURIComponent(slug)}`,
      { cache: "no-store" },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`API respondeu ${response.status}`);
    return (await response.json()) as PublicRoadmapDto;
  },
);

/**
 * C3 — conquista pelo código, ou `null` se não existe. Sem cache de dados: o
 * nome pode ser retirado a qualquer momento e tem de sumir na hora.
 */
export const fetchPublicAchievement = cache(
  async (code: string): Promise<PublicAchievementDto | null> => {
    const response = await fetch(
      `${API_URL}/public/achievements/${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`API respondeu ${response.status}`);
    return (await response.json()) as PublicAchievementDto;
  },
);

export async function fetchPublicSitemap(): Promise<PublicSitemapEntryDto[]> {
  try {
    // Mesmo motivo: despublicado sai do sitemap na hora.
    const response = await fetch(`${API_URL}/public/sitemap`, { cache: "no-store" });
    return response.ok ? ((await response.json()) as PublicSitemapEntryDto[]) : [];
  } catch {
    // Sitemap sem os roadmaps é melhor que sitemap quebrado.
    return [];
  }
}

/** Cores das linhas (globals.css), para as imagens geradas no servidor. */
export const TRACK_COLORS: Record<TargetArea, string> = {
  frontend: "#f0562e",
  backend: "#2f6feb",
  fullstack: "#7a3fd1",
  devops: "#0f8f8c",
};
