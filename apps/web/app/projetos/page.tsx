import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { TARGET_AREAS, type TargetArea } from "@estudeai/shared-types";
import { PublicHeader } from "@/components/public/public-header";
import { TrackCta } from "@/components/public/track-cta";
import { fetchPublicProjects } from "@/lib/public/api";
import { AREA_LABELS, publicTrackLabel } from "@/lib/roadmaps/labels";
import { TRACK_CLASS } from "@/lib/roadmaps/track";
import { SITE_URL, projectPath } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Projetos de programação para o portfólio | estudeAI";
const DESCRIPTION =
  "Ideias de projeto para cada etapa das trilhas de Frontend, Backend, Fullstack e DevOps, com horas estimadas.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // O filtro não cria uma página nova para a busca.
  alternates: { canonical: `${SITE_URL}/projetos` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/projetos`,
    title: TITLE,
    description: DESCRIPTION,
    siteName: "estudeAI",
    locale: "pt_BR",
  },
};

type Props = { searchParams: Promise<{ trilha?: string | string[] }> };

/** Filtro por trilha como links com `?trilha=`: funciona sem JavaScript. */
export default async function ProjectsPage({ searchParams }: Props) {
  await connection();
  const [{ trilha }, projects] = await Promise.all([searchParams, fetchPublicProjects()]);
  const selected = TARGET_AREAS.find((area) => area === trilha) ?? null;
  const visible = selected ? projects.filter((p) => p.area === selected) : projects;
  const filters: { area: TargetArea | null; label: string }[] = [
    { area: null, label: "Todas" },
    ...TARGET_AREAS.map((area) => ({ area, label: AREA_LABELS[area] })),
  ];

  return (
    <div className="flex min-h-full flex-col">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <div className="flex flex-col gap-3">
          <h1>Projetos</h1>
          <p className="text-muted-foreground max-w-2xl text-lg">
            Cada estação das trilhas termina em um projeto. Escolha um no nível em
            que você está e coloque no portfólio.
          </p>
        </div>

        <nav aria-label="Filtrar por trilha">
          <ul className="flex flex-wrap gap-2">
            {filters.map(({ area, label }) => {
              const active = area === selected;
              return (
                <li key={label} className={area ? TRACK_CLASS[area] : undefined}>
                  <Link
                    href={area ? `/projetos?trilha=${area}` : "/projetos"}
                    aria-current={active ? "page" : undefined}
                    scroll={false}
                    className={cn(
                      "border-input flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold",
                      active ? "bg-foreground text-background border-foreground" : "bg-card hover:border-foreground",
                    )}
                  >
                    {area && <span className="bg-line size-2.5 rounded-full" aria-hidden="true" />}
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <ul className="flex flex-col gap-3">
          {visible.map((project) => (
            <li key={project.slug}>
              <Link
                href={projectPath(project.slug)}
                className={cn(
                  TRACK_CLASS[project.area],
                  "group border-border bg-card flex overflow-hidden rounded-lg border transition-shadow hover:shadow-[0_3px_0_var(--border)]",
                )}
              >
                <span className="bg-line w-2 shrink-0" aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 p-4 sm:p-5">
                  <span className="data-label text-ink-faint">
                    {publicTrackLabel(project.trackSlug)} · estação {project.stationNumber} · ~
                    {project.estimatedHours}h
                  </span>
                  <span className="flex items-center justify-between gap-3">
                    <h2 className="text-xl">{project.title}</h2>
                    <ArrowRight
                      className="text-brand-ink size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-muted-foreground line-clamp-2 text-sm">{project.description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <section className="border-border flex flex-col items-start gap-3 border-t pt-8">
          <h2 className="text-xl">Quer saber o que estudar antes de cada um?</h2>
          <p className="text-muted-foreground max-w-2xl">
            O seu roadmap coloca cada projeto depois dos tópicos que ele exige.
          </p>
          <TrackCta />
        </section>
      </main>
    </div>
  );
}
