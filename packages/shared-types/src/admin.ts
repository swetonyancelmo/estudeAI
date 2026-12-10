// Rotas internas (só administradores, ver ADMIN_EMAILS na API): relatório de
// links e painel de métricas. Nada daqui aparece para o usuário final.

export const LINK_STATUSES = ["ok", "broken", "unknown"] as const;
export type LinkStatusDto = (typeof LINK_STATUSES)[number];

export interface LinkReportItemDto {
  url: string;
  kind: "youtube" | "web";
  /** broken = confirmado (404/410, oEmbed negativo); unknown = revisar. */
  status: LinkStatusDto;
  httpStatus: number | null;
  reason: string | null;
  /** Checagens seguidas sem resposta conclusiva. */
  failures: number;
  /** ISO 8601. */
  checkedAt: string;
  /** Tópicos das trilhas que usam o link. */
  usedIn: { track: string; topic: string }[];
  /** Quantos tópicos de roadmaps de usuários têm uma cópia do link. */
  roadmapCopies: number;
}

export interface LinkReportDto {
  /** ISO 8601 da última checagem; nulo se nunca rodou. */
  lastCheckedAt: string | null;
  totals: { urls: number; ok: number; broken: number; unknown: number; unchecked: number };
  /**
   * B.3 — saúde dos links do catálogo de cada trilha, para decidir o que
   * despublicar. Interno: nunca aparece para o usuário final.
   */
  byTrack: TrackLinkHealthDto[];
  broken: LinkReportItemDto[];
  unknown: LinkReportItemDto[];
}

export interface TrackLinkHealthDto {
  slug: string;
  title: string;
  total: number;
  ok: number;
  broken: number;
  /** Checado, mas sem resposta conclusiva (bloqueio, 5xx, rede). */
  unknown: number;
  /** Nunca checado. */
  unchecked: number;
  /** broken + unknown + unchecked: o que pede olho humano. */
  needsReview: number;
}

// C4 — eventos de produto (tabela própria, sem ferramenta paga). Só ids e
// datas: nada de e-mail, IP, navegador ou conteúdo de anotação.
export const PRODUCT_EVENTS = [
  "signup",
  "active_day",
  "roadmap_created",
  "first_topic_completed",
  "roadmap_published",
  "share_opened",
  // V14 — alguém denunciou uma página pública (/r/[slug]).
  "share_reported",
  // Escolha de momento na landing (visitante, sem pessoa associada).
  "entry_zero",
  "entry_some",
  "entry_working",
] as const;
export type ProductEventName = (typeof PRODUCT_EVENTS)[number];

/** Uma taxa: `count` de `base` pessoas (percent nulo quando base = 0). */
export interface RateDto {
  count: number;
  base: number;
  percent: number | null;
}

export interface ProductMetricsDto {
  /** ISO do primeiro evento registrado (a contagem começa aí). */
  since: string | null;
  signups: number;
  /** Cadastrados que criaram pelo menos um roadmap. */
  createdRoadmap: RateDto;
  /** Cadastrados que concluíram a primeira etapa. */
  firstTopicCompleted: RateDto;
  /** Voltaram no dia seguinte ao cadastro (base: quem se cadastrou há 2+ dias). */
  returnedDay2: RateDto;
  /** Voltaram entre o 7º e o 13º dia (base: cadastro há 14+ dias). */
  returnedWeek2: RateDto;
  /** Quem criou roadmap e publicou pelo menos um. */
  publishedRoadmap: RateDto;
  shareOpens: { total: number; last30Days: number };
}

/**
 * V14 — página pública denunciada por visitantes. Só entra quem ainda está
 * publicada; o admin pode despublicar daqui.
 */
export interface ReportedShareDto {
  slug: string;
  reports: number;
  /** ISO da denúncia mais recente. */
  lastReportedAt: string;
}
