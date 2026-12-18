"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { KnownSkill } from "@estudeai/shared-types";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ForkIcon } from "@/components/brand/icons";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { stepOptions, visibleSteps } from "@/lib/wizard/steps";
import { clearMoment, MOMENTS, pendingMoment } from "@/lib/wizard/moments";
import { toWizardAnswers, useWizardStore } from "@/lib/wizard/store";
import { useGenerateRoadmap } from "@/lib/wizard/api";
import { roadmapKeys } from "@/lib/roadmaps/api";
import { WizardProgress } from "./wizard-progress";
import { WizardMultiStep } from "./wizard-multi-step";
import { WizardStep } from "./wizard-step";
import { RoadmapGenerating } from "./roadmap-generating";
import { RoadmapError } from "./roadmap-error";

type StepOptions = ReadonlyArray<{ value: string; label: string; hint: string }>;

/** Tempo para o usuário VER a opção acender antes de a tela trocar. */
const AUTO_ADVANCE_MS = 250;

export function WizardFlow() {
  const {
    stepIndex,
    answers,
    direction,
    select,
    toggleSkill,
    clearSkills,
    next,
    back,
    reset,
    moment,
    applyMoment,
  } = useWizardStore();
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useGenerateRoadmap();

  function handleSubmit() {
    const payload = toWizardAnswers(answers);
    if (payload) {
      mutation.mutate(payload, {
        // Etapa 6: o roadmap já nasce persistido e com id — a tela de resultado
        // virou o detalhe (/roadmaps/:id), onde o progresso é marcável.
        onSuccess: (roadmap) => {
          void queryClient.invalidateQueries({ queryKey: roadmapKeys.list() });
          reset();
          router.replace(`/roadmaps/${roadmap.id}`);
        },
      });
    }
  }

  function restart() {
    reset();
    mutation.reset();
  }

  // Escolha feita na landing: aplica uma vez e apaga, para não voltar depois.
  useEffect(() => {
    const pending = pendingMoment();
    if (!pending) return;
    clearMoment();
    applyMoment(pending.id, pending.prefill);
  }, [applyMoment]);
  const momentLabel = MOMENTS.find((item) => item.id === moment)?.label;

  // Avanço automático: escolher já leva à próxima pergunta. O timer é
  // cancelado se o componente sair ou se outra escolha vier antes.
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
    },
    [],
  );

  // As perguntas dependem das respostas: quem escolhe a área pula a afinidade.
  const steps = visibleSteps(answers);
  const step = steps[Math.min(stepIndex, steps.length - 1)];
  const isLastStep = stepIndex >= steps.length - 1;

  const handleSelect = useCallback(
    (value: string) => {
      if (step.kind !== "single") return;
      // `as never`: correlaciona o campo (union) com seu valor no store tipado.
      select(step.field, value as never);
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      // Na última pergunta não há para onde avançar: gerar é decisão explícita.
      if (!isLastStep) {
        advanceTimer.current = setTimeout(next, AUTO_ADVANCE_MS);
      }
    },
    [select, next, step, isLastStep],
  );

  /** Setas do teclado: escolhem sem avançar (avançar a cada seta pularia a pergunta). */
  const handlePick = useCallback(
    (value: string) => {
      if (step.kind !== "single") return;
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      select(step.field, value as never);
    },
    [select, step],
  );

  // Enquanto a geração pende, a rota vai sendo traçada. Segue exibida depois do sucesso, durante a navegação para o detalhe. As
  // respostas vêm de `mutation.variables` porque o store já foi resetado.
  if ((mutation.isPending || mutation.isSuccess) && mutation.variables) {
    return <RoadmapGenerating answers={mutation.variables} />;
  }

  // Falha na geração (timeout / IA fora do ar / resposta inválida): mensagem + retry.
  if (mutation.isError) {
    return (
      <RoadmapError
        error={mutation.error}
        onRetry={handleSubmit}
        onRestart={restart}
      />
    );
  }

  const canAdvance = answers[step.field] !== undefined;
  const options = stepOptions(step, answers);

  return (
    <div className="flex flex-col gap-10">
      <WizardProgress stepIndex={stepIndex} total={steps.length} />

      {momentLabel && (
        <p className="bg-brand-soft -my-4 rounded-lg px-4 py-3 text-sm">
          Como você escolheu <strong className="font-semibold">{momentLabel}</strong>,
          algumas respostas já vêm marcadas. Confira e mude o que quiser.
        </p>
      )}

      {step.kind === "single" ? (
        <WizardStep
          // key remonta o componente por step → redispara a animação de entrada.
          key={step.field}
          direction={direction}
          title={step.title}
          subtitle={step.subtitle}
          options={options as StepOptions}
          selected={answers[step.field]}
          onSelect={handleSelect}
          onPick={handlePick}
          onConfirm={() => {
            if (!isLastStep) next();
          }}
        />
      ) : (
        <WizardMultiStep
          key={step.field}
          direction={direction}
          title={step.title}
          subtitle={step.subtitle}
          options={step.options}
          none={step.none}
          selected={answers.knownSkills}
          onToggle={(value) => toggleSkill(value as KnownSkill)}
          onNone={clearSkills}
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => {
            // Um avanço automático pendente não pode atropelar o "voltar".
            if (advanceTimer.current) clearTimeout(advanceTimer.current);
            back();
          }}
          disabled={stepIndex === 0}
          className="-ml-3"
        >
          <ArrowLeft className="size-4" />
          Voltar
        </Button>

        {isLastStep ? (
          <Button size="lg" onClick={handleSubmit} disabled={!canAdvance}>
            <ForkIcon className="size-5" />
            Gerar minha rota
          </Button>
        ) : (
          // Só aparece para quem voltou a uma pergunta já respondida: na ida,
          // escolher uma opção já avança sozinho.
          canAdvance && (
            <Button variant="outline" onClick={next}>
              Avançar
              <ArrowRight className="size-4" />
            </Button>
          )
        )}
      </div>

      {/* Os atalhos numéricos só existem nas perguntas de escolha única. */}
      {step.kind === "single" && (
        <p className="text-ink-faint hidden text-sm sm:block">
          Dica: use as teclas de <Kbd>1</Kbd> a <Kbd>{options.length}</Kbd> para
          responder, ou as setas e <Kbd>Enter</Kbd>.
        </p>
      )}
    </div>
  );
}
