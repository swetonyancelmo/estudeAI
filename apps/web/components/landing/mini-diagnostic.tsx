"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import type { KnownSkill, WizardAnswers } from "@estudeai/shared-types";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { RouteLine } from "@/components/brand/route-line";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { WizardProgress } from "@/components/wizard/wizard-progress";
import { cn } from "@/lib/utils";
import {
  LANDING_STEPS,
  STEP_SHORT_LABELS,
  stepOptions,
  visibleSteps,
  type WizardStepConfig,
} from "@/lib/wizard/steps";

type Answers = Partial<WizardAnswers>;

/** Tempo para a pessoa VER a opção acender antes de a pergunta trocar. */
const AUTO_ADVANCE_MS = 250;

/** O card de opção, igual para rádio e checkbox. */
const OPTION_CLASS =
  "border-input bg-card hover:border-foreground/40 has-[[data-checked]]:border-brand has-[[data-checked]]:bg-brand-soft has-[:focus-visible]:ring-ring/50 flex h-full min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition-[border-color,background-color] duration-150 has-[:focus-visible]:ring-3";

/** A resposta de uma pergunta em texto, para o resumo do final. */
function answerLabel(step: WizardStepConfig, answers: Answers): string {
  const options = stepOptions(step, answers);
  if (step.kind === "single") {
    return options.find((option) => option.value === answers[step.field])?.label ?? "";
  }
  const labels = options
    .filter((option) => answers.knownSkills?.some((skill) => skill === option.value))
    .map((option) => option.label);
  return labels.length > 0 ? labels.join(", ") : step.none.label;
}

/**
 * Amostra do diagnóstico na landing: as mesmas perguntas, opções e condições do
 * wizard (`LANDING_STEPS`), uma por vez. As respostas vivem só neste
 * componente: não vão para a API, para o `useWizardStore` nem para o navegador.
 */
export function MiniDiagnostic() {
  const [answers, setAnswers] = useState<Answers>({});
  /** Posição em `steps`; igual ao total quando todas foram respondidas. */
  const [position, setPosition] = useState(0);
  /** Nula até a primeira troca: a pergunta inicial não entra animada. */
  const [direction, setDirection] = useState<"forward" | "back" | null>(null);

  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusTitle = useRef(false);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Só o clique (ou toque) avança sozinho. No teclado, as setas selecionam ao
   * percorrer as opções, e avançar a cada uma pularia a pergunta.
   */
  const viaPointer = useRef(false);

  const steps = visibleSteps(answers, LANDING_STEPS);
  const step = steps[position];

  function cancelAdvance() {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }
  useEffect(() => cancelAdvance, []);

  // A pergunta anterior sai da tela com o foco dentro: ele vai para o novo
  // título, que o leitor de tela anuncia e de onde o Tab segue para as opções.
  useEffect(() => {
    if (!focusTitle.current) return;
    focusTitle.current = false;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView({ block: "nearest" });
  }, [position]);

  function goTo(next: number) {
    cancelAdvance();
    focusTitle.current = true;
    setDirection(next > position ? "forward" : "back");
    setPosition(next);
  }

  function select(field: WizardStepConfig["field"], value: string) {
    setAnswers((current) => {
      const next = { ...current, [field]: value } as Answers;
      // A tecnologia é da área: trocar a área apaga a escolha anterior.
      if (field === "area" && value !== current.area) delete next.technology;
      return next;
    });
    cancelAdvance();
    if (viaPointer.current) {
      advanceTimer.current = setTimeout(() => goTo(position + 1), AUTO_ADVANCE_MS);
    }
  }

  function toggleSkill(skill: KnownSkill) {
    setAnswers((current) => {
      const skills = current.knownSkills ?? [];
      return {
        ...current,
        knownSkills: skills.includes(skill)
          ? skills.filter((item) => item !== skill)
          : [...skills, skill],
      };
    });
  }

  const titleProps = {
    id: titleId,
    ref: titleRef,
    tabIndex: -1,
    className: "scroll-mt-28 outline-none",
  };
  const entrance =
    direction &&
    cn(
      "animate-in fade-in-0 duration-300",
      direction === "forward" ? "slide-in-from-right-4" : "slide-in-from-left-4",
    );

  if (!step) {
    return (
      <Panel>
        <RouteLine stops={steps.length} reached={steps.length} />
        <div className={cn("flex flex-1 flex-col gap-6", entrance)}>
          <div className="flex flex-col gap-1.5">
            <h3 {...titleProps}>É só isso. O próximo passo é o seu roadmap.</h3>
            <p className="text-muted-foreground">
              Isto foi uma amostra e nada foi salvo. Depois do cadastro, você responde
              para valer e recebe a trilha.
            </p>
          </div>
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {steps.map((item) => (
              <div key={item.field} className="border-border flex gap-4 border-t py-2.5">
                <dt className="data-label text-ink-faint w-24 shrink-0 pt-0.5">
                  {STEP_SHORT_LABELS[item.field]}
                </dt>
                <dd className="min-w-0 font-medium">{answerLabel(item, answers)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" className="-ml-3" onClick={() => goTo(steps.length - 1)}>
            <ArrowLeft />
            Voltar
          </Button>
          <Button
            variant="ghost"
            className="sm:ml-auto"
            onClick={() => {
              setAnswers({});
              goTo(0);
            }}
          >
            <RotateCcw />
            Refazer
          </Button>
          <Link href="/register" className={buttonVariants({ className: "w-full sm:w-auto" })}>
            Criar conta grátis
          </Link>
        </div>
      </Panel>
    );
  }

  const options = stepOptions(step, answers);
  const answered = answers[step.field] !== undefined;
  const isLast = position === steps.length - 1;
  const noSkills = answers.knownSkills?.length === 0;

  return (
    <Panel>
      <WizardProgress stepIndex={position} total={steps.length} />

      <div key={step.field} className={cn("flex flex-1 flex-col gap-5", entrance)}>
        <div className="flex flex-col gap-1.5">
          <h3 {...titleProps}>{step.title}</h3>
          <p className="text-muted-foreground">{step.subtitle}</p>
          {step.note && <p className="text-ink-faint text-sm">{step.note}</p>}
        </div>

        {step.kind === "single" ? (
          <RadioGroup
            aria-labelledby={titleId}
            value={(answers[step.field] as string | undefined) ?? null}
            onValueChange={(value) => select(step.field, value as string)}
            onPointerDownCapture={() => {
              viaPointer.current = true;
            }}
            onKeyDownCapture={() => {
              viaPointer.current = false;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && answered) {
                event.preventDefault();
                goTo(position + 1);
              }
            }}
            className="gap-2.5 sm:grid-cols-2"
          >
            {options.map((option) => (
              <label key={option.value} className={OPTION_CLASS}>
                <RadioGroupItem
                  value={option.value}
                  className="after:hidden focus-visible:ring-0"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="font-heading text-lg font-bold">{option.label}</span>
                  <span className="text-muted-foreground text-sm">{option.hint}</span>
                </span>
              </label>
            ))}
          </RadioGroup>
        ) : (
          <div role="group" aria-labelledby={titleId} className="flex flex-col gap-2.5">
            <ul className="flex flex-wrap gap-2 sm:grid sm:grid-cols-2 sm:gap-2.5 md:grid-cols-3">
              {(step.optionsFor?.(answers) ?? step.options).map((option) => (
                <li key={option.value}>
                  <label className={cn(OPTION_CLASS, "px-3 py-2")}>
                    <Checkbox
                      checked={answers.knownSkills?.includes(option.value) ?? false}
                      onCheckedChange={() => toggleSkill(option.value)}
                      className="after:hidden focus-visible:ring-0"
                    />
                    <span className="min-w-0 text-sm font-medium">{option.label}</span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              aria-pressed={noSkills}
              onClick={() => setAnswers((current) => ({ ...current, knownSkills: [] }))}
              className={cn(
                "bg-card min-h-12 cursor-pointer rounded-lg border px-4 py-2 text-left text-sm font-medium transition-[border-color,background-color] duration-150",
                noSkills
                  ? "border-brand bg-brand-soft"
                  : "border-input hover:border-foreground/40 border-dashed",
              )}
            >
              {step.none.label}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          className="-ml-3"
          disabled={position === 0}
          onClick={() => goTo(position - 1)}
        >
          <ArrowLeft />
          Voltar
        </Button>
        <Button variant="outline" disabled={!answered} onClick={() => goTo(position + 1)}>
          {isLast ? "Concluir" : "Próxima"}
          <ArrowRight />
        </Button>
      </div>
    </Panel>
  );
}

/** Altura mínima: as perguntas têm tamanhos diferentes e a página pularia. */
function Panel({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-border bg-card mt-10 flex min-h-[30rem] max-w-3xl flex-col gap-7 rounded-lg border p-5 shadow-[0_3px_0_var(--border)] sm:p-7">
      {children}
    </div>
  );
}
