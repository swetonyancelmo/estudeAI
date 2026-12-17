import {
  TRACK_CATALOG,
  UNDECIDED_AREA,
  publishedTracks,
  type Affinity,
  type LearningGoal,
  type TargetArea,
  type TrackCatalogEntry,
  type WizardAnswers,
} from '@estudeai/shared-types';

/**
 * Área para quem respondeu "ainda não sei" (docs/TRILHAS.md §4).
 *
 * Tabela em vez de pontuação, de propósito: são 6 casos, cabem na tela, e a
 * resposta "por que caí nessa trilha?" é uma linha daqui. Quem quer construir
 * o próprio produto precisa das duas pontas, por isso `startup` leva a
 * fullstack — menos para quem se identifica com infraestrutura.
 */
const UNDECIDED_AREA_CHOICE: Record<
  Affinity,
  Record<LearningGoal, TargetArea>
> = {
  visual: { mercado: 'frontend', startup: 'fullstack' },
  logica: { mercado: 'backend', startup: 'fullstack' },
  infra: { mercado: 'devops', startup: 'devops' },
};

/**
 * Escolhe a trilha a partir das respostas. Sem IA e sem banco: quem escolheu a
 * área fica com ela; quem não sabe é decidido por afinidade + objetivo. Dentro
 * da área vale a tecnologia escolhida ou, sem escolha, a trilha padrão.
 *
 * `affinity` ausente com área indefinida não passa da validação do DTO; o
 * `visual` aqui é só o que mantém a função total.
 */
export function chooseTrack(
  answers: Pick<WizardAnswers, 'area' | 'affinity' | 'goal' | 'technology'>,
  catalog: readonly TrackCatalogEntry[] = TRACK_CATALOG,
): TrackCatalogEntry {
  if (answers.area === UNDECIDED_AREA) {
    const area =
      UNDECIDED_AREA_CHOICE[answers.affinity ?? 'visual'][answers.goal];
    return publishedTracks(area, catalog)[0];
  }
  const tracks = publishedTracks(answers.area, catalog);
  return (
    tracks.find((track) => track.technology === answers.technology) ?? tracks[0]
  );
}
