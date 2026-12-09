import {
  countSteps,
  stepPercent,
  stepProgress,
  stepsBreakdown,
  stepsLabel,
} from '@estudeai/shared-types';

/**
 * A contagem de etapas é a mesma no servidor e no web (vem do pacote
 * compartilhado): etapas = paradas + checkpoints. Foi a divergência entre
 * "43 paradas" no cabeçalho e "13/52 etapas" na barra que motivou isto.
 */
describe('etapas (shared-types/steps)', () => {
  const topic = (isCompleted = false) => ({
    kind: 'topic' as const,
    isCompleted,
  });
  const project = (isCompleted = false) => ({
    kind: 'project' as const,
    isCompleted,
  });

  it('conta paradas + checkpoints como etapas', () => {
    const items = [
      ...Array.from({ length: 43 }, (_, i) => topic(i < 12)),
      ...Array.from({ length: 9 }, (_, i) => project(i < 1)),
    ];
    expect(countSteps(items)).toEqual({
      total: 52,
      completed: 13,
      stops: 43,
      checkpoints: 9,
    });
    expect(stepsBreakdown(countSteps(items))).toBe(
      '43 paradas + 9 checkpoints',
    );
  });

  it('o progresso usa o mesmo total do cabeçalho', () => {
    const counts = countSteps([topic(true), topic(), project()]);
    expect(stepProgress(counts.completed, counts.total)).toEqual({
      completedTopics: 1,
      totalTopics: 3,
      percent: 33,
    });
  });

  it('tópico sem kind (roadmap antigo) conta como parada', () => {
    expect(countSteps([{ isCompleted: true }])).toMatchObject({
      stops: 1,
      checkpoints: 0,
    });
  });

  it('percentual 0 sem etapas e arredondado', () => {
    expect(stepPercent(0, 0)).toBe(0);
    expect(stepPercent(2, 3)).toBe(67);
  });

  it('singular e plural', () => {
    expect(stepsLabel(1)).toBe('1 etapa');
    expect(stepsLabel(52)).toBe('52 etapas');
    expect(
      stepsBreakdown({ total: 1, completed: 0, stops: 1, checkpoints: 0 }),
    ).toBe('1 parada');
  });
});
