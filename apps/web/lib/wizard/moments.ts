import type { EntryMoment, WizardAnswers } from "@estudeai/shared-types";
import { UNDECIDED_AREA } from "@estudeai/shared-types";

/**
 * "Em que momento você está?" (landing). Cada opção marca no diagnóstico só o
 * que o momento de fato indica; o resto a pessoa responde, e tudo pode ser
 * mudado. Para ajustar o preenchimento, basta mexer em `prefill`.
 */
export const MOMENTS: ReadonlyArray<{
  id: EntryMoment;
  label: string;
  hint: string;
  prefill: Partial<WizardAnswers>;
}> = [
  {
    id: "zero",
    label: "Não sei nada",
    hint: "Nunca programei, ou mal comecei.",
    prefill: { goal: "mercado", area: UNDECIDED_AREA, knownSkills: [] },
  },
  {
    id: "some",
    label: "Sei algo, e agora?",
    hint: "Já estudei um pouco e não sei qual é o próximo passo.",
    prefill: {
      goal: "mercado",
      area: UNDECIDED_AREA,
      knownSkills: ["logica-programacao"],
    },
  },
  {
    id: "working",
    label: "Já estou na área",
    hint: "Trabalho com tecnologia e quero preencher lacunas.",
    prefill: { knownSkills: ["logica-programacao", "git"] },
  },
];

const STORAGE_KEY = "estudeai:momento";
/** Passado disso, um clique antigo não deve desviar um login qualquer. */
const TTL_MS = 24 * 60 * 60 * 1000;

/**
 * A escolha precisa atravessar cadastro ou login, então fica no navegador até
 * o diagnóstico abrir. Sem `localStorage` (modo privado restrito), a pessoa só
 * responde tudo manualmente.
 */
export function saveMoment(id: EntryMoment): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, at: Date.now() }));
  } catch {
    // Sem armazenamento: segue sem pré-seleção.
  }
}

/** A escolha pendente, se houver e ainda for recente. Não apaga. */
export function pendingMoment(): (typeof MOMENTS)[number] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const { id, at } = JSON.parse(raw) as { id?: string; at?: number };
    if (typeof at !== "number" || Date.now() - at > TTL_MS) return null;
    return MOMENTS.find((moment) => moment.id === id) ?? null;
  } catch {
    return null;
  }
}

export function clearMoment(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nada a apagar.
  }
}
