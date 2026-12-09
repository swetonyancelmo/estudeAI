import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Check, FileText, Play } from "lucide-react";
import {
  countSteps,
  stepsBreakdown,
  stepsLabel,
  type PublicRoadmapDto,
  type PublicResourceDto,
} from "@estudeai/shared-types";
import { Wordmark } from "@/components/brand/wordmark";
import { RouteProgress } from "@/components/roadmap/progress-bar";
import { buttonVariants } from "@/components/ui/button";
import { fetchPublicRoadmap } from "@/lib/public/api";
import { AREA_LABELS } from "@/lib/roadmaps/labels";
import { TRACK_CLASS } from "@/lib/roadmaps/track";
import { SITE_URL, publicRoadmapPath } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ShareViewBeacon } from "./view-beacon";

type Props = { params: Promise<{ slug: string }> };

function describe(roadmap: PublicRoadmapDto): string {
  const steps = countSteps(roadmap.modules.flatMap((m) => m.topics));
  const progress = roadmap.progress ? ` ${roadmap.progress.percent}% concluído.` : "";
  return `Roadmap de ${roadmap.trackTitle} com ${roadmap.modules.length} estações, ${stepsLabel(steps.total)} e ~${roadmap.totalHours}h de estudo, com materiais gratuitos para cada tópico.${progress}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const roadmap = await fetchPublicRoadmap(slug);
  // Privado/despublicado: a página é 404 e nunca indexável.
  if (!roadmap) return { title: "Roadmap não encontrado", robots: { index: false, follow: false } };

  const title = roadmap.progress
    ? `Roadmap ${AREA_LABELS[roadmap.targetArea]}: ${roadmap.progress.percent}% concluído | estudeAI`
    : `Roadmap de ${roadmap.trackTitle} | estudeAI`;
  const description = describe(roadmap);
  const url = `${SITE_URL}${publicRoadmapPath(slug)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { type: "article", url, title, description, siteName: "estudeAI", locale: "pt_BR" },
    twitter: { card: "summary_large_image", title, description },
  };
}

function ResourceIcon({ resource }: { resource: PublicResourceDto }) {
  const Icon = resource.source === "docs" ? BookOpen : resource.type === "article" ? FileText : Play;
  return <Icon className="text-ink-faint mt-0.5 size-4 shrink-0" aria-hidden="true" />;
}

/**
 * C1 — página pública de um roadmap: só leitura, sem login. Mostra a trilha,
 * as estações, as etapas, as horas, os links dos materiais e, se o dono quis,
 * o progresso. Nada de dado pessoal (a API nem envia).
 */
export default async function PublicRoadmapPage({ params }: Props) {
  const { slug } = await params;
  const roadmap = await fetchPublicRoadmap(slug);
  if (!roadmap) notFound();

  const steps = countSteps(roadmap.modules.flatMap((m) => m.topics));
  const area = AREA_LABELS[roadmap.targetArea];
  const url = `${SITE_URL}${publicRoadmapPath(slug)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: `Roadmap de ${roadmap.trackTitle}`,
    description: describe(roadmap),
    url,
    inLanguage: "pt-BR",
    isAccessibleForFree: true,
    provider: { "@type": "Organization", name: "estudeAI", url: SITE_URL },
    timeRequired: `PT${roadmap.totalHours}H`,
    syllabusSections: roadmap.modules.map((module) => ({
      "@type": "Syllabus",
      name: module.title,
      description: module.description,
    })),
  };

  return (
    <div className={cn(TRACK_CLASS[roadmap.targetArea], "flex min-h-full flex-col")}>
      <ShareViewBeacon slug={slug} />
      <script
        type="application/ld+json"
        // JSON.stringify não escapa "<": troca para não fechar a tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <header className="border-border bg-card flex items-center justify-between gap-3 border-b px-5 py-2 sm:px-10">
        <Wordmark href="/" />
        <Link href="/register" className={cn(buttonVariants({ size: "sm" }), "max-sm:h-11")}>
          Montar meu roadmap
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <section className="border-border bg-card overflow-hidden rounded-lg border">
          <div className="bg-line h-2" aria-hidden="true" />
          <div className="flex flex-col gap-6 p-5 sm:p-8">
            <div className="flex flex-col gap-2">
              <p className="data-label text-ink-faint">Roadmap público · Trilha {area}</p>
              <h1>{roadmap.trackTitle}</h1>
              <p className="data-label text-ink-faint">
                {roadmap.modules.length} {roadmap.modules.length === 1 ? "estação" : "estações"} ·{" "}
                {stepsLabel(steps.total)} ({stepsBreakdown(steps)}) · ~{roadmap.totalHours}h de estudo
              </p>
            </div>
            {roadmap.progress && (
              <RouteProgress progress={roadmap.progress} stops={roadmap.modules.length + 1} />
            )}
          </div>
        </section>

        <ol className="flex flex-col gap-4" aria-label={`Estações da trilha ${area}`}>
          {roadmap.modules.map((module, index) => (
            <li key={index} className="border-border bg-card flex flex-col gap-3 rounded-lg border p-4 sm:p-5">
              <h2 className="flex items-baseline gap-3 text-xl">
                <span className="data-label text-ink-faint">{String(index + 1).padStart(2, "0")}</span>
                {module.title}
              </h2>
              <p className="text-muted-foreground text-sm">{module.description}</p>
              <ul className="flex flex-col">
                {module.topics.map((topic, topicIndex) => (
                  <li key={topicIndex} className="border-border flex flex-col gap-1.5 border-t py-3">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      {topic.isCompleted !== undefined && (
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                            topic.isCompleted ? "border-line bg-line text-white" : "border-input",
                          )}
                        >
                          {topic.isCompleted && <Check className="size-3" strokeWidth={3.5} aria-hidden="true" />}
                          <span className="sr-only">{topic.isCompleted ? "concluída" : "pendente"}</span>
                        </span>
                      )}
                      {topic.kind === "project" && (
                        <span className="border-line rounded-sm border px-1.5 py-0.5 text-xs font-semibold">Projeto</span>
                      )}
                      <span className="font-medium">{topic.title}</span>
                      {topic.estimatedHours !== undefined && (
                        <span className="data-label text-ink-faint">~{topic.estimatedHours}h</span>
                      )}
                    </p>
                    {topic.description && <p className="text-muted-foreground text-sm">{topic.description}</p>}
                    {topic.resources.length > 0 && (
                      <ul className="flex flex-col gap-1 pl-1">
                        {topic.resources.map((resource) => (
                          <li key={resource.url} className="flex items-start gap-2 text-sm">
                            <ResourceIcon resource={resource} />
                            <a
                              href={resource.url}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="text-brand-ink underline-offset-2 hover:underline"
                            >
                              {resource.title}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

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
