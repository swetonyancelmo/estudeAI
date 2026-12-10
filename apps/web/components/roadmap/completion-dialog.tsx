"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, ChartColumn, FileDown, Plus } from "lucide-react";
import { countSteps, stepsLabel, type RoadmapDetailDto } from "@estudeai/shared-types";
import { RouteLine } from "@/components/brand/route-line";
import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { achievementPath, completionPdfPath } from "@/lib/achievements/format";
import { useRoadmapStats } from "@/lib/roadmaps/api";
import type { CompletionMilestone } from "@/lib/roadmaps/completion";
import { studyHref } from "@/lib/roadmaps/study";
import { TRACK_CLASS, moduleHours, roadmapFacts } from "@/lib/roadmaps/track";
import { localTimeZone, localToday } from "@/lib/study/time";
import { cn } from "@/lib/utils";

/**
 * Resumo sóbrio ao fechar uma estação ou a rota inteira (D12). Sem confete,
 * sem som, sem badge: a linha que se desenha até a próxima estação já é a
 * comemoração. Com `prefers-reduced-motion`, o traçado aparece pronto (o
 * bloco de movimento do globals.css zera as transições).
 *
 * Os números de quiz e desafios vêm das estatísticas do roadmap; se a
 * consulta falhar, eles somem e o resto do resumo continua.
 */
export function CompletionDialog({
  roadmap,
  milestone,
  onClose,
}: {
  roadmap: RoadmapDetailDto;
  milestone: CompletionMilestone | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={milestone !== null} onOpenChange={(open) => !open && onClose()}>
      {/* O diálogo abre num portal, fora da `.track-*` da página: a classe
          vem junto para a linha manter a cor da trilha. */}
      <DialogContent className={TRACK_CLASS[roadmap.targetArea]}>
        {milestone?.kind === "module" && (
          <ModuleSummary roadmap={roadmap} milestone={milestone} onClose={onClose} />
        )}
        {milestone?.kind === "roadmap" && (
          <RoadmapSummary roadmap={roadmap} milestone={milestone} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** A linha "se desenha": começa na estação de antes e anda uma no mount. */
function DrawnLine({ stops, from }: { stops: number; from: number }) {
  const [reached, setReached] = useState(from);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReached(from + 1));
    return () => cancelAnimationFrame(frame);
  }, [from]);
  // `pr-10`: o botão de fechar do diálogo fica no canto, na altura da linha.
  return <RouteLine stops={stops} reached={reached} size="sm" className="py-1 pr-10" />;
}

function useStats(roadmapId: string) {
  const [today] = useState(() => localToday());
  const [timeZone] = useState(() => localTimeZone());
  return useRoadmapStats(roadmapId, today, timeZone);
}

function Facts({ items }: { items: (string | false | null | undefined)[] }) {
  return (
    <ul className="data-label text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
      {items.filter(Boolean).map((item) => (
        <li key={item as string}>{item}</li>
      ))}
    </ul>
  );
}

/** Estação fechada = um projeto novo para mostrar. */
function PortfolioInvite({ onClose }: { onClose: () => void }) {
  return (
    <p className="border-line border-l-[3px] pl-3 text-sm">
      Que tal deixar o projeto pronto para mostrar?{" "}
      <Link
        href="/portfolio"
        onClick={onClose}
        className="text-brand-ink font-semibold underline underline-offset-4"
      >
        Abrir o checklist de portfólio
      </Link>
    </p>
  );
}

/** C3 — link para a página pública e verificável da conquista. */
function AchievementLink({
  achievement,
  onClose,
}: {
  achievement?: { code: string } | null;
  onClose: () => void;
}) {
  if (!achievement) return null;
  return (
    <Link
      href={achievementPath(achievement.code)}
      onClick={onClose}
      className={buttonVariants({ variant: "outline" })}
    >
      <BadgeCheck className="size-4" />
      Ver e compartilhar a conquista
    </Link>
  );
}

function ModuleSummary({
  roadmap,
  milestone,
  onClose,
}: {
  roadmap: RoadmapDetailDto;
  milestone: Extract<CompletionMilestone, { kind: "module" }>;
  onClose: () => void;
}) {
  const stats = useStats(roadmap.id);
  const { module, moduleIndex, pendingProject, nextModule, nextModuleStart } = milestone;
  // O marco foi calculado ANTES do clique; a contagem vem do roadmap atual
  // (já com a etapa concluída), senão o resumo diria "6 de 7" numa estação fechada.
  const current = roadmap.modules.find((candidate) => candidate.id === module.id) ?? module;
  const steps = countSteps(current.topics);
  const quiz = stats.data?.quizByModule.find((item) => item.moduleId === module.id);
  const hours = moduleHours(module);

  return (
    <>
      <DrawnLine stops={roadmap.modules.length + 1} from={moduleIndex} />
      <DialogHeader>
        <DialogTitle>
          Estação {moduleIndex + 1} concluída: {module.title}
        </DialogTitle>
        <DialogDescription render={<div />}>
          <Facts
            items={[
              `${steps.completed} de ${stepsLabel(steps.total)} concluídas`,
              hours > 0 && `~${hours}h estimadas`,
              quiz && quiz.answered > 0 && `${quiz.correct} de ${quiz.answered} certas no quiz`,
            ]}
          />
        </DialogDescription>
      </DialogHeader>
      {pendingProject && (
        <p className="text-muted-foreground text-sm">
          Falta o checkpoint da estação: {pendingProject.title}.
        </p>
      )}
      {/* Só com o projeto feito: antes disso não há o que mostrar. */}
      {!pendingProject && <PortfolioInvite onClose={onClose} />}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap sm:justify-start">
        {pendingProject ? (
          <Link
            href={studyHref(roadmap.id, pendingProject.id)}
            onClick={onClose}
            className={buttonVariants()}
          >
            Fazer o projeto
            <ArrowRight className="size-4" />
          </Link>
        ) : (
          nextModule &&
          nextModuleStart && (
            <Link
              href={studyHref(roadmap.id, nextModuleStart.id)}
              onClick={onClose}
              className={cn(buttonVariants(), "h-auto min-h-11 max-w-full py-2 whitespace-normal")}
            >
              Seguir para a Estação {moduleIndex + 2}: {nextModule.title}
              <ArrowRight className="size-4 shrink-0" />
            </Link>
          )
        )}
        <Link
          href={`/roadmaps/${roadmap.id}/evolucao`}
          onClick={onClose}
          className={buttonVariants({ variant: "outline" })}
        >
          <ChartColumn className="size-4" />
          Ver minha evolução
        </Link>
        <AchievementLink achievement={milestone.achievement} onClose={onClose} />
      </div>
    </>
  );
}

function RoadmapSummary({
  roadmap,
  milestone,
  onClose,
}: {
  roadmap: RoadmapDetailDto;
  milestone: Extract<CompletionMilestone, { kind: "roadmap" }>;
  onClose: () => void;
}) {
  const stats = useStats(roadmap.id);
  const facts = roadmapFacts(roadmap.modules);
  const [now] = useState(() => Date.now());
  const weeks = Math.max(
    1,
    Math.ceil((now - new Date(roadmap.createdAt).getTime()) / (7 * 24 * 60 * 60 * 1000)),
  );
  const challenges = stats.data?.challenges;

  return (
    <>
      <DrawnLine stops={roadmap.modules.length + 1} from={roadmap.modules.length - 1} />
      <DialogHeader>
        <DialogTitle>Rota concluída</DialogTitle>
        <DialogDescription render={<div />}>
          <Facts
            items={[
              `~${facts.totalHours}h de estudo`,
              `${weeks} ${weeks === 1 ? "semana" : "semanas"} desde o início`,
              challenges &&
                challenges.total > 0 &&
                `${challenges.passed} de ${challenges.total} desafios resolvidos`,
            ]}
          />
        </DialogDescription>
      </DialogHeader>
      <PortfolioInvite onClose={onClose} />
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:flex-wrap sm:justify-start">
        <Link
          href={`/roadmaps/${roadmap.id}/evolucao`}
          onClick={onClose}
          className={buttonVariants()}
        >
          <ChartColumn className="size-4" />
          Ver minha evolução
        </Link>
        <Link href="/wizard" onClick={onClose} className={buttonVariants({ variant: "outline" })}>
          <Plus className="size-4" />
          Novo roadmap
        </Link>
        <AchievementLink achievement={milestone.achievement} onClose={onClose} />
        {milestone.achievement && (
          <a
            href={completionPdfPath(milestone.achievement.code)}
            download
            className={buttonVariants({ variant: "outline" })}
          >
            <FileDown className="size-4" />
            Baixar PDF de conclusão
          </a>
        )}
      </div>
      {milestone.achievement && (
        <p className="text-muted-foreground text-sm">
          O PDF usa o nome público da sua conta. Para incluir ou mudar, acesse{" "}
          <Link href="/conta" onClick={onClose} className="underline underline-offset-2">
            Sua conta
          </Link>
          .
        </p>
      )}
    </>
  );
}
