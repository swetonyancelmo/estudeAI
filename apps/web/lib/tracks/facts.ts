import type { TrackSlug } from "@estudeai/shared-types";

/**
 * Ficha de cada trilha curada COMPLETA, para a landing (redesign v2, Fase 5).
 *
 * O web não tem leitura pública das trilhas (pendência P7), então os números
 * ficam aqui, copiados de `apps/api/src/tracks/content/{slug}.json`
 * (`modules.length`, soma de `modules[].topics.length`, um `project` por
 * módulo e soma de `topics[].challenges.length`), conferidos em 10/12/2026.
 * Mudou o conteúdo de uma trilha, atualize aqui junto: os desafios são
 * conferidos por `track-content.spec.ts` na API.
 *
 * O roadmap de cada pessoa é um recorte disto: menos tempo por semana e o que
 * ela já sabe tiram paradas. Por isso a landing fala da trilha, não do roadmap.
 */
export const TRACK_FACTS: Record<
  TrackSlug,
  { stations: number; stops: number; projects: number; challenges: number }
> = {
  frontend: { stations: 9, stops: 52, projects: 9, challenges: 11 },
  "frontend-angular": { stations: 9, stops: 53, projects: 9, challenges: 9 },
  backend: { stations: 9, stops: 53, projects: 9, challenges: 0 },
  "backend-java": { stations: 9, stops: 55, projects: 9, challenges: 0 },
  "backend-python": { stations: 9, stops: 51, projects: 9, challenges: 0 },
  // Ainda não publicada: o conteúdo entra aos poucos (módulos 1 a 6 por ora).
  "backend-csharp": { stations: 6, stops: 36, projects: 6, challenges: 0 },
  fullstack: { stations: 9, stops: 53, projects: 9, challenges: 0 },
  devops: { stations: 9, stops: 52, projects: 9, challenges: 0 },
};

/** "9 estações · 52 paradas · 9 projetos". */
export function trackFactsLine(slug: TrackSlug): string {
  const { stations, stops, projects } = TRACK_FACTS[slug];
  return `${stations} estações · ${stops} paradas · ${projects} projetos`;
}
