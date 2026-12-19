// C3 — conquistas: registro de progresso verificável. NÃO é certificado de
// instituição; os textos da interface dizem isso com todas as letras.

import type { TargetArea } from "./roadmap";

export type AchievementKind = "station" | "roadmap";

/** Formato do código de verificação: XXXXX-XXXXX, sem 0/O/1/I/L. */
export const ACHIEVEMENT_CODE_PATTERN = /^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/;

/** Devolvido junto do toggle quando concluir a etapa fecha uma estação ou a rota. */
export interface AchievementSummaryDto {
  code: string;
  kind: AchievementKind;
}

/** Página pública /conquista/:code — nada além disto sai da API. */
export interface PublicAchievementDto {
  code: string;
  kind: AchievementKind;
  targetArea: TargetArea;
  trackTitle: string;
  /**
   * Nome curto da trilha, ex.: "Backend com Java". Se o roadmap de origem foi
   * apagado, fica o nome da área.
   */
  trackLabel: string;
  /** Só em conquista de estação. */
  stationTitle: string | null;
  stationNumber: number | null;
  stationsTotal: number;
  /** % da rota concluída no momento da conquista. */
  percent: number;
  /** Minutos de estudo registrados na rota até a conquista. */
  minutesStudied: number;
  completedAt: string;
  /** Nome público da pessoa, só se ela preencheu em Sua conta. */
  holderName: string | null;
}

export interface ProfileDto {
  /** Nome mostrado nas conquistas. Nulo = não mostrar nome. */
  publicName: string | null;
}

export type UpdateProfileRequestDto = ProfileDto;

export const PUBLIC_NAME_MAX = 60;
