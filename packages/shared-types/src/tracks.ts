import type { KnownSkill, TargetArea } from "./roadmap";

// Catálogo das trilhas: a fonte única de quais existem, em que área ficam e
// qual tecnologia ensinam. `targetArea` é a ÁREA do roadmap (decide cor e
// agrupamento); `trackSlug` é a TRILHA (decide conteúdo). Uma área pode ter
// várias trilhas, uma por tecnologia.

/** Tecnologia principal de uma trilha, quando a área permite escolher. */
export const TECHNOLOGIES = ["react", "angular", "nodejs", "java", "python", "csharp"] as const;
export type Technology = (typeof TECHNOLOGIES)[number];

/** Resposta "não sei, escolham por mim" da pergunta de tecnologia. */
export const UNDECIDED_TECHNOLOGY = "nao-sei";
export type WizardTechnology = Technology | typeof UNDECIDED_TECHNOLOGY;

export const TECHNOLOGY_NAMES: Record<Technology, string> = {
  react: "React",
  angular: "Angular",
  nodejs: "Node.js",
  java: "Java",
  python: "Python",
  csharp: "C#",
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
  /**
   * Habilidades que marcam algum tópico da trilha como concluído: o wizard só
   * pergunta por elas. Um teste da API confere a lista contra o conteúdo.
   */
  skills: readonly KnownSkill[];
}

/**
 * Em ordem de exibição. A primeira publicada de cada área é a trilha padrão:
 * é ela que recebe quem não escolheu tecnologia.
 */
export const TRACK_CATALOG = [
  { slug: "frontend", area: "frontend", technology: "react", label: "Frontend", hint: "A biblioteca mais usada para criar interfaces na web.", published: true, skills: ["logica-programacao", "html-css", "javascript", "typescript", "git", "terminal-linux", "http-apis", "react", "nodejs", "cloud"] },
  { slug: "frontend-angular", area: "frontend", technology: "angular", label: "Frontend Angular", hint: "O framework completo do Google, comum em empresas grandes.", published: true, skills: ["logica-programacao", "html-css", "javascript", "typescript", "git", "terminal-linux", "http-apis", "angular", "nodejs", "cloud"] },
  { slug: "backend", area: "backend", technology: "nodejs", label: "Backend", hint: "JavaScript também no servidor, a mesma linguagem do navegador.", published: true, skills: ["logica-programacao", "javascript", "typescript", "git", "terminal-linux", "sql", "http-apis", "nodejs", "docker", "cloud"] },
  { slug: "backend-java", area: "backend", technology: "java", label: "Backend Java", hint: "A linguagem de bancos, governos e grandes empresas, com Spring Boot.", published: true, skills: ["git", "terminal-linux", "sql", "http-apis", "java", "docker", "cloud"] },
  { slug: "backend-python", area: "backend", technology: "python", label: "Backend Python", hint: "Sintaxe simples e muito usada em APIs, dados e IA, com FastAPI.", published: true, skills: ["git", "terminal-linux", "sql", "http-apis", "python", "docker", "cloud"] },
  { slug: "backend-csharp", area: "backend", technology: "csharp", label: "Backend C#", hint: "A linguagem da Microsoft, forte em empresas, com ASP.NET Core.", published: false, skills: ["git", "terminal-linux", "sql", "http-apis", "csharp", "docker", "cloud"] },
  { slug: "fullstack", area: "fullstack", technology: null, label: "Fullstack", hint: null, published: true, skills: ["logica-programacao", "html-css", "javascript", "typescript", "git", "terminal-linux", "sql", "http-apis", "react", "nodejs", "docker", "cloud"] },
  { slug: "devops", area: "devops", technology: null, label: "DevOps", hint: null, published: true, skills: ["git", "terminal-linux", "http-apis", "docker", "cloud"] },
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
