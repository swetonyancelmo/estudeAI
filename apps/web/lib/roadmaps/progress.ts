import {
  countSteps,
  stepProgress,
  type PersistedModuleDto,
  type RoadmapProgressDto,
} from "@estudeai/shared-types";

/**
 * Mesma fórmula do backend (UserRoadmapService.toProgress). Existe aqui por um
 * motivo só: a atualização OTIMISTA precisa recalcular o percentual antes de a
 * resposta chegar. Fora desse caminho, o progresso vem sempre do servidor —
 * esta função não é uma segunda fonte de verdade, é um palpite de um frame.
 */
export function computeProgress(
  modules: PersistedModuleDto[],
): RoadmapProgressDto {
  const steps = countSteps(modules.flatMap((module) => module.topics));
  return stepProgress(steps.completed, steps.total);
}
