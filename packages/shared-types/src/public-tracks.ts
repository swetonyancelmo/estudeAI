import type { TargetArea, TrackTopicLevel } from "./roadmap";
import type { TrackSlug } from "./tracks";

// Catálogo público das trilhas (`/trilhas`). Lista de campos fechada: quiz,
// desafios e soluções não fazem parte deste contrato.

/** Item de `GET /public/tracks`. */
export interface PublicTrackSummaryDto {
  slug: TrackSlug;
  area: TargetArea;
  title: string;
  description: string;
  moduleCount: number;
  topicCount: number;
  projectCount: number;
  /** Tópicos + projetos da trilha completa. */
  totalHours: number;
}

export interface PublicTrackTopicDto {
  title: string;
  level: TrackTopicLevel;
  /** `false`: só entra no roadmap de quem tem mais tempo. */
  required: boolean;
  estimatedHours: number;
}

export interface PublicTrackProjectDto {
  title: string;
  description: string;
  estimatedHours: number;
}

export interface PublicTrackModuleDto {
  slug: string;
  title: string;
  description: string;
  topics: PublicTrackTopicDto[];
  project: PublicTrackProjectDto;
}

/** `GET /public/tracks/:slug`. */
export interface PublicTrackDto extends PublicTrackSummaryDto {
  modules: PublicTrackModuleDto[];
}

/** Roteiro de um projeto de estação. */
export interface ProjectGuideDto {
  /** O que entregar. */
  deliverables: string[];
  /** Passo a passo. */
  steps: string[];
  /** Como saber que terminou. */
  doneWhen: string[];
}

/** Item de `GET /public/projects`. */
export interface PublicProjectSummaryDto extends PublicTrackProjectDto {
  /** `<trilha>-<módulo>`, ex.: `frontend-css`. */
  slug: string;
  trackSlug: TrackSlug;
  area: TargetArea;
  moduleSlug: string;
  moduleTitle: string;
  /** Posição do módulo na trilha, começando em 1. */
  stationNumber: number;
}

/** `GET /public/projects/:slug`. */
export interface PublicProjectDto extends PublicProjectSummaryDto {
  /** Nulo enquanto o roteiro daquela trilha não foi escrito. */
  guide: ProjectGuideDto | null;
}
