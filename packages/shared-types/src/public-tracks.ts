import type { TargetArea, TrackTopicLevel } from "./roadmap";

// Catálogo público das trilhas (`/trilhas`). Lista de campos fechada: quiz,
// desafios e soluções não fazem parte deste contrato.

/** Item de `GET /public/tracks`. */
export interface PublicTrackSummaryDto {
  slug: TargetArea;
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
