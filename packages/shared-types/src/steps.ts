// Contagem de "etapas" do roadmap: o ÚNICO termo e o ÚNICO cálculo de
// quantidade usados na interface (cabeçalho, estações, barra, dashboard,
// página pública e conquistas).
//
//   etapas = paradas (tópicos de estudo) + checkpoints (projetos de módulo)
//
// A API usa estas funções para montar o `RoadmapProgressDto`, e o web usa as
// mesmas para o palpite otimista e para a ficha: não há segunda fórmula.

import type { RoadmapProgressDto, TopicKind } from "./roadmap";

export interface StepLike {
  kind?: TopicKind;
  isCompleted: boolean;
}

export interface StepCounts {
  /** Etapas no total: paradas + checkpoints. */
  total: number;
  completed: number;
  /** Paradas de estudo (`kind: "topic"`). */
  stops: number;
  /** Checkpoints: os projetos que fecham cada estação. */
  checkpoints: number;
}

export function countSteps(items: StepLike[]): StepCounts {
  let completed = 0;
  let checkpoints = 0;
  for (const item of items) {
    if (item.isCompleted) completed += 1;
    if (item.kind === "project") checkpoints += 1;
  }
  return {
    total: items.length,
    completed,
    stops: items.length - checkpoints,
    checkpoints,
  };
}

/** Percentual arredondado; 0 quando não há etapas. */
export function stepPercent(completed: number, total: number): number {
  return total === 0 ? 0 : Math.round((completed / total) * 100);
}

/** Progresso do roadmap a partir dos brutos (etapas concluídas / etapas). */
export function stepProgress(
  completed: number,
  total: number,
): RoadmapProgressDto {
  return {
    completedTopics: completed,
    totalTopics: total,
    percent: stepPercent(completed, total),
  };
}

/** "1 etapa" / "52 etapas". */
export function stepsLabel(count: number): string {
  return `${count} ${count === 1 ? "etapa" : "etapas"}`;
}

/** Texto curto que explica a conta, para cabeçalhos e páginas públicas. */
export function stepsBreakdown({ stops, checkpoints }: StepCounts): string {
  const stopText = `${stops} ${stops === 1 ? "parada" : "paradas"}`;
  if (checkpoints === 0) return stopText;
  return `${stopText} + ${checkpoints} ${checkpoints === 1 ? "checkpoint" : "checkpoints"}`;
}
