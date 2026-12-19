import {
  ArrayUnique,
  IsArray,
  IsIn,
  ValidateBy,
  ValidateIf,
  type ValidationArguments,
} from 'class-validator';
import {
  AFFINITIES,
  KNOWN_SKILLS,
  LEARNING_GOALS,
  LEARNING_STYLES,
  TECHNOLOGIES,
  UNDECIDED_TECHNOLOGY,
  UNDECIDED_AREA,
  WEEKLY_TIMES,
  WIZARD_AREAS,
  publishedTracks,
  type Affinity,
  type KnownSkill,
  type LearningGoal,
  type LearningStyle,
  type Technology,
  type WizardTechnology,
  type WeeklyTime,
  type WizardAnswers,
  type WizardArea,
} from '@estudeai/shared-types';

function isTechnologyOfArea(value: unknown, area: WizardArea): boolean {
  if (value === UNDECIDED_TECHNOLOGY) return true;
  if (!TECHNOLOGIES.includes(value as Technology)) return false;
  return (
    area === UNDECIDED_AREA ||
    publishedTracks(area).some((track) => track.technology === value)
  );
}

/**
 * Payload de POST /roadmap/generate. Valida cada campo contra os const arrays
 * do shared-types — mesma fonte de verdade usada no frontend.
 */
export class WizardAnswersDto implements WizardAnswers {
  @IsIn(LEARNING_GOALS, { message: 'Objetivo inválido.' })
  goal: LearningGoal;

  @IsIn(WIZARD_AREAS, { message: 'Área inválida.' })
  area: WizardArea;

  /**
   * Obrigatória só para quem não escolheu a área — é ela que decide a trilha.
   * Para os demais o campo é opcional (e ignorado), mas se vier tem de ser um
   * valor conhecido: lixo não entra no banco nem por um campo que não é usado.
   */
  @ValidateIf(
    (answers: WizardAnswersDto) =>
      answers.area === UNDECIDED_AREA || answers.affinity !== undefined,
  )
  @IsIn(AFFINITIES, { message: 'Preferência de afinidade inválida.' })
  affinity?: Affinity;

  /**
   * Opcional, e "nao-sei" vale o mesmo que ausente. Se vier outra, precisa ser
   * de uma trilha
   * publicada da área escolhida. Com a área indefinida o campo é ignorado, mas
   * ainda tem de ser um valor conhecido, como em `affinity`.
   */
  @ValidateIf((answers: WizardAnswersDto) => answers.technology !== undefined)
  @ValidateBy({
    name: 'isTechnologyOfArea',
    validator: {
      validate: (value: unknown, args?: ValidationArguments) =>
        isTechnologyOfArea(value, (args?.object as WizardAnswersDto).area),
      defaultMessage: () => 'Tecnologia inválida para a área escolhida.',
    },
  })
  technology?: WizardTechnology;

  /** Lista vazia é resposta válida: "estou começando do zero". */
  @IsArray({ message: 'Habilidades inválidas.' })
  @ArrayUnique({ message: 'Habilidades repetidas.' })
  @IsIn(KNOWN_SKILLS, { each: true, message: 'Habilidade desconhecida.' })
  knownSkills: KnownSkill[];

  @IsIn(WEEKLY_TIMES, { message: 'Tempo semanal inválido.' })
  weeklyTime: WeeklyTime;

  @IsIn(LEARNING_STYLES, { message: 'Estilo de aprendizado inválido.' })
  learningStyle: LearningStyle;
}
