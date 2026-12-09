import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { AchievementShare } from "@/components/achievements/achievement-share";
import { buttonVariants } from "@/components/ui/button";
import { fetchPublicAchievement } from "@/lib/public/api";
import {
  achievementDate,
  achievementTitle,
  achievementUrl,
  badgeUrl,
} from "@/lib/achievements/format";
import { AREA_LABELS } from "@/lib/roadmaps/labels";
import { TRACK_CLASS } from "@/lib/roadmaps/track";
import { formatMinutes } from "@/lib/study/time";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const achievement = await fetchPublicAchievement(code);
  // Conquistas só circulam por link: nunca indexadas (o OG continua valendo).
  const robots = { index: false, follow: false };
  if (!achievement) return { title: "Conquista não encontrada", robots };
  const title = `${achievementTitle(achievement)} | estudeAI`;
  const description = `Registro de progresso no estudeAI, ${achievementDate(achievement.completedAt)}. Código de verificação ${achievement.code}.`;
  return {
    title,
    description,
    robots,
    alternates: { canonical: achievementUrl(code) },
    openGraph: { type: "article", url: achievementUrl(code), title, description, siteName: "estudeAI", locale: "pt_BR" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/**
 * C3 — página pública e verificável de uma conquista. Texto honesto: é um
 * registro de progresso na plataforma, não um certificado de instituição.
 */
export default async function AchievementPage({ params }: Props) {
  const { code } = await params;
  const achievement = await fetchPublicAchievement(code);
  if (!achievement) notFound();

  const facts: [string, string][] = [
    ["Trilha", `${achievement.trackTitle} (${AREA_LABELS[achievement.targetArea]})`],
    ...(achievement.kind === "station"
      ? ([["Estação", `${achievement.stationNumber} de ${achievement.stationsTotal}: ${achievement.stationTitle}`]] as [string, string][])
      : []),
    ["Concluída em", achievementDate(achievement.completedAt)],
    ["Rota concluída", `${achievement.percent}%`],
    ["Tempo de estudo registrado", achievement.minutesStudied > 0 ? formatMinutes(achievement.minutesStudied) : "não registrado"],
    ["Código de verificação", achievement.code],
  ];

  return (
    <div className={cn(TRACK_CLASS[achievement.targetArea], "flex min-h-full flex-col")}>
      <header className="border-border bg-card flex items-center justify-between gap-3 border-b px-5 py-2 sm:px-10">
        <Wordmark href="/" />
        <Link href="/register" className={cn(buttonVariants({ size: "sm" }), "max-sm:h-11")}>
          Montar meu roadmap
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <section className="border-border bg-card overflow-hidden rounded-lg border">
          <div className="bg-line h-2" aria-hidden="true" />
          <div className="flex flex-col gap-6 p-5 sm:p-8">
            <div className="flex flex-col gap-2">
              <p className="data-label text-ink-faint flex items-center gap-1.5">
                <BadgeCheck className="size-4" aria-hidden="true" />
                Registro de progresso verificado no estudeAI
              </p>
              <h1>{achievementTitle(achievement)}</h1>
              {achievement.holderName && (
                <p className="text-lg">
                  por <strong>{achievement.holderName}</strong>
                </p>
              )}
            </div>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
              {facts.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground text-sm">{label}</dt>
                  <dd className={cn("font-medium", label === "Código de verificação" && "font-mono")}>{value}</dd>
                </div>
              ))}
            </dl>
            {/* Mesmo badge que vai para o README. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={badgeUrl(achievement.code)} alt="" height={20} className="h-5 w-auto self-start" />
            <p className="text-muted-foreground border-border border-t pt-4 text-sm">
              Este é um registro de progresso gerado pela plataforma estudeAI a partir das
              etapas marcadas como concluídas e do tempo de estudo registrado. Não é um
              certificado de curso nem de instituição de ensino. Esta página confirma que o
              código acima existe e corresponde a estes dados.
            </p>
          </div>
        </section>

        <section aria-labelledby="compartilhar" className="flex flex-col gap-4">
          <h2 id="compartilhar" className="text-xl">Compartilhar</h2>
          <AchievementShare achievement={achievement} />
        </section>

        <section className="border-border bg-card flex flex-col items-start gap-3 rounded-lg border p-5 sm:p-8">
          <h2 className="text-xl">Monte o seu roadmap</h2>
          <p className="text-muted-foreground">
            Responda até 6 perguntas e receba uma trilha de Frontend, Backend, Fullstack ou DevOps
            no seu ritmo, com materiais gratuitos para cada etapa.
          </p>
          <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "min-h-12")}>
            Montar meu roadmap
            <ArrowRight className="size-5" />
          </Link>
        </section>
      </main>
    </div>
  );
}
