// C1 — roadmap público e compartilhável.
//
// Padrão: PRIVADO. A pessoa publica (e despublica) pelo controle
// "Compartilhar"; o link usa um slug aleatório, não adivinhável. A página
// pública nunca leva dado pessoal: sem e-mail, sem nome, sem anotações, sem
// andamento de materiais, sem a justificativa (escrita a partir das respostas
// do wizard) e sem ids internos.

import type { RoadmapProgressDto, ResourceSource, ResourceType, TargetArea, TopicKind } from "./roadmap";

/** GET/PUT /roadmap/:id/share — estado do compartilhamento (só o dono). */
export interface ShareSettingsDto {
  isPublic: boolean;
  /** Nasce na primeira publicação e é mantido ao despublicar e republicar. */
  slug: string | null;
  /** Mostrar o % concluído na página pública. */
  showProgress: boolean;
  /** ISO 8601 da publicação atual; nulo enquanto privado. */
  publishedAt: string | null;
}

/** Payload de PUT /roadmap/:id/share. */
export interface UpdateShareSettingsRequestDto {
  isPublic: boolean;
  showProgress?: boolean;
}

export interface PublicResourceDto {
  title: string;
  url: string;
  type: ResourceType;
  source: ResourceSource;
}

export interface PublicTopicDto {
  kind: TopicKind;
  title: string;
  /** Só nos checkpoints (projetos). */
  description?: string;
  estimatedHours?: number;
  /** Só existe quando o dono escolheu mostrar o progresso. */
  isCompleted?: boolean;
  resources: PublicResourceDto[];
}

export interface PublicModuleDto {
  title: string;
  description: string;
  topics: PublicTopicDto[];
}

/** GET /public/roadmaps/:slug — sem autenticação. */
export interface PublicRoadmapDto {
  slug: string;
  targetArea: TargetArea;
  /** Nome da trilha curada ("Desenvolvimento Frontend"). */
  trackTitle: string;
  /** Nome curto da trilha, ex.: "Backend com Java". */
  trackLabel: string;
  /** ISO 8601. */
  publishedAt: string;
  totalHours: number;
  /** Nulo quando o dono não quer mostrar o progresso. */
  progress: RoadmapProgressDto | null;
  modules: PublicModuleDto[];
}

/** GET /public/sitemap — só roadmaps publicados. */
export interface PublicSitemapEntryDto {
  slug: string;
  /** ISO 8601. */
  lastModified: string;
}
