import type { TargetArea } from "./roadmap";

// Catálogo das trilhas: a fonte única de quais existem, em que área ficam e
// qual tecnologia ensinam. `targetArea` é a ÁREA do roadmap (decide cor e
// agrupamento); `trackSlug` é a TRILHA (decide conteúdo). Uma área pode ter
// várias trilhas, uma por tecnologia.

/** Tecnologia principal de uma trilha, quando a área permite escolher. */
export const TECHNOLOGIES = ["react", "nodejs", "java"] as const;
export type Technology = (typeof TECHNOLOGIES)[number];

/** Resposta "não sei, escolham por mim" da pergunta de tecnologia. */
export const UNDECIDED_TECHNOLOGY = "nao-sei";
export type WizardTechnology = Technology | typeof UNDECIDED_TECHNOLOGY;

export const TECHNOLOGY_NAMES: Record<Technology, string> = {
  react: "React",
  nodejs: "Node.js",
  java: "Java",
};

export interface TrackCatalogEntry {
  /** Nome do JSON em `apps/api/src/tracks/content` e chave no banco. Não muda. */
  slug: string;
  area: TargetArea;
  /** Nula nas áreas em que não há o que escolher (Fullstack, DevOps). */
  technology: Technology | null;
  /** Como a trilha aparece para a pessoa, depois da palavra "Trilha". */
  label: string;
  /** Onde a tecnologia é usada, em uma linha. Aparece na opção do wizard. */
  hint: string | null;
  /** `false`: o conteúdo está sendo escrito; ninguém a vê nem a recebe. */
  published: boolean;
}

/**
 * Em ordem de exibição. A primeira publicada de cada área é a trilha padrão:
 * é ela que recebe quem não escolheu tecnologia.
 */
export const TRACK_CATALOG = [
  { slug: "frontend", area: "frontend", technology: "react", label: "Frontend", hint: "A biblioteca mais usada para criar interfaces na web.", published: true },
  { slug: "backend", area: "backend", technology: "nodejs", label: "Backend", hint: "JavaScript também no servidor, a mesma linguagem do navegador.", published: true },
  { slug: "backend-java", area: "backend", technology: "java", label: "Backend Java", hint: "A linguagem de bancos, governos e grandes empresas, com Spring Boot.", published: false },
  { slug: "fullstack", area: "fullstack", technology: null, label: "Fullstack", hint: null, published: true },
  { slug: "devops", area: "devops", technology: null, label: "DevOps", hint: null, published: true },
] as const satisfies readonly TrackCatalogEntry[];

export type TrackSlug = (typeof TRACK_CATALOG)[number]["slug"];

// As funções aceitam outro catálogo só para os testes: assim dá para conferir
// uma área com várias tecnologias antes de existir uma publicada.
type Catalog = readonly TrackCatalogEntry[];

export function findTrack(
  slug: string | null | undefined,
  catalog: Catalog = TRACK_CATALOG,
): TrackCatalogEntry | null {
  return catalog.find((track) => track.slug === slug) ?? null;
}

/** Trilhas publicadas de uma área; a primeira é a padrão. */
export function publishedTracks(
  area: TargetArea,
  catalog: Catalog = TRACK_CATALOG,
): TrackCatalogEntry[] {
  return catalog.filter((track) => track.area === area && track.published);
}

/** A área tem o que escolher: a pergunta de tecnologia só aparece nesse caso. */
export function hasTechnologyChoice(
  area: TargetArea,
  catalog: Catalog = TRACK_CATALOG,
): boolean {
  return publishedTracks(area, catalog).length > 1;
}

/**
 * Nome da trilha de um roadmap. Roadmaps antigos não têm trilha de origem
 * (`slug` nulo): para eles vale o nome da área.
 */
export function trackLabel(
  slug: string | null | undefined,
  area: TargetArea,
  catalog: Catalog = TRACK_CATALOG,
): string {
  return (findTrack(slug, catalog) ?? findTrack(area, catalog))?.label ?? area;
}
