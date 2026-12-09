// Contagem de "etapas" do roadmap: o ÚNICO termo e o ÚNICO cálculo de
// quantidade usados na interface (cabeçalho, estações, barra, dashboard,
// página pública e conquistas).
//
//   etapas = paradas (tópicos de estudo) + checkpoints (projetos de módulo)
//
// A API usa estas funções para montar o `RoadmapProgressDto`, e o web usa as
// mesmas para o palpite otimista e para a ficha: não há segunda fórmula.

import type {
  ResourceDto,
  ResourceStatus,
  RoadmapProgressDto,
  TopicKind,
} from "./roadmap";

export interface StepLike {
  kind?: TopicKind;
  /** Ausente na página pública com o progresso oculto: conta como pendente. */
  isCompleted?: boolean;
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

// ---------------------------------------------------------------------------
// Materiais de uma parada (vídeos, docs e leituras).
//
// Regra única: CONCLUIR A PARADA CONTA TODOS OS MATERIAIS DELA COMO VISTOS.
// É derivado na leitura, sem reescrever o andamento de cada material: se a
// pessoa desmarcar a parada, volta a ver o que de fato abriu. Assim nunca
// aparece "0 de 3 materiais" numa parada concluída.
// ---------------------------------------------------------------------------


/** Status exibido de um material, já com a regra da parada concluída. */
export function effectiveResourceStatus(
  resource: Pick<ResourceDto, "status">,
  topicCompleted: boolean,
): ResourceStatus {
  return topicCompleted ? "completed" : resource.status;
}

export interface MaterialCounts {
  total: number;
  seen: number;
  videos: number;
  docs: number;
  readings: number;
}

/**
 * Contagem dos materiais de uma parada, na mesma divisão da sala de estudo:
 * vídeos do YouTube, documentação oficial e o resto como leitura.
 */
export function countMaterials(topic: {
  isCompleted: boolean;
  resources: Pick<ResourceDto, "status" | "source" | "type">[];
}): MaterialCounts {
  const counts: MaterialCounts = { total: 0, seen: 0, videos: 0, docs: 0, readings: 0 };
  for (const resource of topic.resources) {
    counts.total += 1;
    if (effectiveResourceStatus(resource, topic.isCompleted) === "completed") counts.seen += 1;
    if (resource.source === "docs") counts.docs += 1;
    else if (resource.source === "youtube" && resource.type !== "article") counts.videos += 1;
    else counts.readings += 1;
  }
  return counts;
}

/** "2 vídeos, 1 doc" — o que compõe o total, na ordem da sala de estudo. */
export function materialsBreakdown({ videos, docs, readings }: MaterialCounts): string {
  const parts: string[] = [];
  if (videos > 0) parts.push(`${videos} ${videos === 1 ? "vídeo" : "vídeos"}`);
  if (docs > 0) parts.push(`${docs} ${docs === 1 ? "doc" : "docs"}`);
  if (readings > 0) parts.push(`${readings} ${readings === 1 ? "leitura" : "leituras"}`);
  return parts.join(", ");
}
