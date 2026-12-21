import { create } from "zustand";
import {
  UNDECIDED_AREA,
  hasTechnologyChoice,
  type EntryMoment,
  type KnownSkill,
  type WizardAnswers,
} from "@estudeai/shared-types";
import { visibleSkills, visibleSteps, type SingleField } from "./steps";

/** Direção da última transição, para animar o slide no sentido certo. */
export type StepDirection = "forward" | "back";

interface WizardState {
  /** Posição dentro de `visibleSteps(answers)`, não do array completo. */
  stepIndex: number;
  /** Respostas parciais — sobrevivem ao voltar (FR-01.3). */
  answers: Partial<WizardAnswers>;
  direction: StepDirection;
  /** Momento escolhido na landing que pré-marcou respostas (só para avisar). */
  moment: EntryMoment | null;
  /** Começa o diagnóstico de novo com as respostas do momento já marcadas. */
  applyMoment: (moment: EntryMoment, prefill: Partial<WizardAnswers>) => void;
  /** Grava a resposta de uma pergunta de escolha única (sem avançar). */
  select: <K extends SingleField>(field: K, value: WizardAnswers[K]) => void;
  /** Liga/desliga uma habilidade na pergunta de múltipla escolha. */
  toggleSkill: (skill: KnownSkill) => void;
  /** "Estou começando do zero": responde a pergunta com a lista vazia. */
  clearSkills: () => void;
  next: () => void;
  back: () => void;
  reset: () => void;
}

export const useWizardStore = create<WizardState>((set) => ({
  stepIndex: 0,
  answers: {},
  direction: "forward",
  moment: null,
  applyMoment: (moment, prefill) =>
    set({ stepIndex: 0, answers: { ...prefill }, direction: "forward", moment }),
  select: (field, value) =>
    set((s) => {
      const answers = { ...s.answers, [field]: value };
      // A tecnologia é da área: trocar a área apaga a escolha anterior.
      if (field === "area" && value !== s.answers.area) delete answers.technology;
      return { answers };
    }),
  toggleSkill: (skill) =>
    set((s) => {
      const current = s.answers.knownSkills ?? [];
      return {
        answers: {
          ...s.answers,
          knownSkills: current.includes(skill)
            ? current.filter((item) => item !== skill)
            : [...current, skill],
        },
      };
    }),
  clearSkills: () =>
    set((s) => ({ answers: { ...s.answers, knownSkills: [] } })),
  next: () =>
    set((s) => ({
      direction: "forward",
      // O total depende das respostas: quem escolhe a área pula a afinidade.
      stepIndex: Math.min(s.stepIndex + 1, visibleSteps(s.answers).length - 1),
    })),
  back: () =>
    set((s) => ({
      direction: "back",
      stepIndex: Math.max(s.stepIndex - 1, 0),
    })),
  reset: () =>
    set({ stepIndex: 0, answers: {}, direction: "forward", moment: null }),
}));

/**
 * Monta o payload do POST a partir das respostas parciais, ou `null` se ainda
 * falta alguma. A afinidade só vai junto quando decidiu a trilha: quem
 * respondeu "não sei", escolheu a afinidade e depois voltou para escolher uma
 * área não envia a resposta que ficou para trás. A tecnologia, só quando a
 * área tem o que escolher. Uma habilidade marcada que deixou de aparecer
 * (Java, depois de trocar a tecnologia) também fica de fora.
 */
export function toWizardAnswers(
  answers: Partial<WizardAnswers>,
): WizardAnswers | null {
  const { goal, area, affinity, technology, weeklyTime, learningStyle } = answers;
  let { knownSkills } = answers;
  if (
    goal === undefined ||
    area === undefined ||
    knownSkills === undefined ||
    weeklyTime === undefined ||
    learningStyle === undefined
  ) {
    return null;
  }

  const shown = visibleSkills(answers);
  knownSkills = knownSkills.filter((skill) => shown.includes(skill));

  if (area !== UNDECIDED_AREA) {
    // Só vai se a pergunta apareceu: sem escolha na área, vale a trilha padrão.
    const chosen =
      technology !== undefined && hasTechnologyChoice(area) ? { technology } : {};
    return { goal, area, ...chosen, knownSkills, weeklyTime, learningStyle };
  }
  if (affinity === undefined) {
    return null;
  }
  return { goal, area, affinity, knownSkills, weeklyTime, learningStyle };
}
