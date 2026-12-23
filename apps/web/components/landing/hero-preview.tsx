import NumberFlow from "@number-flow/react";
import type { EntryMoment } from "@estudeai/shared-types";
import { AnimatePresence, LazyMotion, domAnimation, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { RouteLine } from "@/components/brand/route-line";
import { EXAMPLE_TOPICS } from "@/components/landing/example-topics";
import { Station } from "@/components/landing/station";
import { cn } from "@/lib/utils";

interface PreviewState {
  /** Módulos concluídos, de `TOTAL_MODULES`. */
  modulesDone: number;
  percent: number;
  hoursLeft: number;
  currentStop: string;
  nextStop: string;
  topics: ReadonlyArray<{ title: string; hours: number; done: boolean }>;
}

const TOTAL_MODULES = 6;

const DEFAULT_STATE: PreviewState = {
  modulesDone: 2,
  percent: 38,
  hoursLeft: 41,
  currentStop: "CSS e layout",
  nextStop: "JavaScript",
  topics: EXAMPLE_TOPICS.slice(0, 3),
};

/**
 * A mesma trilha de exemplo vista de cada momento do `EntryMoments`.
 * Ilustrativo. Todo estado tem três tópicos, para o card não mudar de altura.
 */
const MOMENT_STATES: Record<EntryMoment, PreviewState> = {
  zero: {
    modulesDone: 0,
    percent: 0,
    hoursLeft: 66,
    currentStop: "Fundamentos da web",
    nextStop: "HTML semântico",
    topics: [
      { title: "Como a web funciona", hours: 3, done: false },
      { title: "Terminal básico", hours: 3, done: false },
      { title: "Git: commits e branches", hours: 5, done: false },
    ],
  },
  some: {
    modulesDone: 1,
    percent: 22,
    hoursLeft: 51,
    currentStop: "HTML semântico",
    nextStop: "CSS e layout",
    topics: [
      { title: "Estrutura de uma página", hours: 3, done: true },
      { title: "Formulários", hours: 3, done: false },
      { title: "Acessibilidade básica", hours: 3, done: false },
    ],
  },
  working: {
    modulesDone: 4,
    percent: 72,
    hoursLeft: 18,
    currentStop: "React com TypeScript",
    nextStop: "Projeto no ar",
    topics: [
      { title: "Componentes, JSX e props", hours: 6, done: true },
      { title: "Estado e eventos", hours: 6, done: false },
      { title: "Busca de dados em APIs", hours: 6, done: false },
    ],
  },
};

/**
 * Prévia do produto no hero: um roadmap em andamento, do jeito que ele aparece.
 * `moment` nulo é o estado padrão.
 */
export function HeroPreview({ moment }: { moment: EntryMoment | null }) {
  const state = moment ? MOMENT_STATES[moment] : DEFAULT_STATE;
  // Só muda a duração, nunca o HTML: o servidor não conhece essa preferência.
  const reducedMotion = useReducedMotion();

  return (
    <div
      role="img"
      aria-label={`Prévia de um roadmap: trilha Frontend com ${state.percent}% concluído, parada atual ${state.currentStop}, próxima parada ${state.nextStop}`}
      className="track-frontend border-foreground bg-card flex flex-col gap-6 rounded-lg border-2 p-6 shadow-[6px_6px_0_var(--brand)] sm:p-7 lg:rotate-1"
    >
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2.5">
            <span className="bg-line size-3 rounded-full" />
            <span className="font-heading text-xl font-bold">Trilha Frontend</span>
          </span>
          <span className="data-label text-ink-faint">
            {state.modulesDone}/{TOTAL_MODULES} módulos · ~{state.hoursLeft}h pela frente
          </span>
        </div>
        <span className="font-heading flex items-baseline text-3xl leading-none font-extrabold">
          <NumberFlow value={state.percent} locales="pt-BR" />
          <span className="text-xl">%</span>
        </span>
      </div>

      {/* Uma estação por módulo, mais o destino. */}
      <RouteLine stops={TOTAL_MODULES + 1} reached={state.modulesDone} />

      <LazyMotion features={domAnimation} strict>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={moment ?? "padrao"}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: reducedMotion ? 0 : 0.16, ease: "easeOut" }}
            className="flex flex-col gap-6"
          >
            <div className="border-border flex flex-col gap-3 border-t pt-5">
              <span className="text-brand-ink text-xs font-semibold">Você está aqui</span>
              <span className="font-heading text-xl font-bold">{state.currentStop}</span>
              <ul className="flex flex-col">
                {state.topics.map((topic) => (
                  <li
                    key={topic.title}
                    className="border-border flex items-center gap-3 border-b py-2.5 last:border-0"
                  >
                    <Station done={topic.done} />
                    <span
                      className={cn("flex-1", topic.done && "text-muted-foreground line-through")}
                    >
                      {topic.title}
                    </span>
                    <span className="data-label text-ink-faint">~{topic.hours}h</span>
                  </li>
                ))}
              </ul>
            </div>

            <span className="data-label text-ink-faint">próxima parada: {state.nextStop}</span>
          </m.div>
        </AnimatePresence>
      </LazyMotion>
    </div>
  );
}
