import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { PublicTrackDto, TrackTopicLevel } from "@estudeai/shared-types";
import { PublicHeader } from "@/components/public/public-header";
import { TrackCta } from "@/components/public/track-cta";
import { fetchPublicTrack } from "@/lib/public/api";
import { publicTrackLabel } from "@/lib/roadmaps/labels";
import { TRACK_CLASS } from "@/lib/roadmaps/track";
import { SITE_URL, projectPath, trackPath } from "@/lib/site";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

const LEVEL_LABELS: Record<TrackTopicLevel, string> = {
  iniciante: "iniciante",
  intermediario: "intermediário",
  avancado: "avançado",
};

function describe(track: PublicTrackDto): string {
  return `Trilha ${publicTrackLabel(track.slug)} com ${track.moduleCount} módulos, ${track.topicCount} tópicos e ${track.projectCount} projetos práticos, cerca de ${track.totalHours}h de estudo.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const track = await fetchPublicTrack(slug);
  if (!track) return { title: "Trilha não encontrada", robots: { index: false, follow: false } };

  const title = `Trilha ${publicTrackLabel(track.slug)}: o que estudar, em ordem | estudeAI`;
  const description = describe(track);
  const url = `${SITE_URL}${trackPath(track.slug)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "article", url, title, description, siteName: "estudeAI", locale: "pt_BR" },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Trilha completa, sem login: módulos como estações de uma linha. */
export default async function TrackPage({ params }: Props) {
  const { slug } = await params;
  const track = await fetchPublicTrack(slug);
  if (!track) notFound();

  return (
    <div className={cn(TRACK_CLASS[track.area], "flex min-h-full flex-col")}>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <Link
          href="/trilhas"
          className="text-muted-foreground hover:text-foreground -mb-4 flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Todas as trilhas
        </Link>

        <header className="border-border bg-card overflow-hidden rounded-lg border">
          <div className="bg-line h-2" aria-hidden="true" />
          <div className="flex flex-col gap-4 p-5 sm:p-8">
            <div className="flex flex-col gap-2">
              <h1>{track.title}</h1>
              <p className="text-muted-foreground">{track.description}</p>
              <p className="data-label text-ink-faint">
                {track.moduleCount} estações · {track.topicCount} paradas ·{" "}
                {track.projectCount} projetos · ~{track.totalHours}h de estudo
              </p>
            </div>
            <TrackCta />
            <p className="text-muted-foreground text-sm">
              Esta é a trilha completa. O seu roadmap é um recorte dela, de acordo
              com o seu tempo por semana e o que você já sabe.
            </p>
          </div>
        </header>

        <ol className="flex flex-col" aria-label="Módulos da trilha">
          {track.modules.map((module, index) => (
            <li key={module.slug} id={module.slug} className="flex scroll-mt-4 gap-3 sm:gap-5">
              <div className="flex w-8 shrink-0 flex-col items-center" aria-hidden="true">
                <span className="border-line bg-background data-label flex size-8 shrink-0 items-center justify-center rounded-full border-[3px]">
                  {index + 1}
                </span>
                {index < track.modules.length - 1 && <span className="border-line w-0 flex-1 border-l-[3px]" />}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-3 pb-10">
                <div className="flex flex-col gap-1">
                  <h2 className="text-xl">{module.title}</h2>
                  <p className="text-muted-foreground text-sm">{module.description}</p>
                </div>

                <ul className="border-border bg-card flex flex-col rounded-lg border px-4">
                  {module.topics.map((topic) => (
                    <li
                      key={topic.title}
                      className="border-border flex items-baseline justify-between gap-3 border-b py-3 last:border-0"
                    >
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-medium">{topic.title}</span>
                        <span className="text-ink-faint text-xs">
                          {LEVEL_LABELS[topic.level]}
                          {!topic.required && " · opcional"}
                        </span>
                      </span>
                      <span className="data-label text-ink-faint shrink-0">~{topic.estimatedHours}h</span>
                    </li>
                  ))}
                </ul>

                <div className="border-line flex flex-col gap-1.5 rounded-lg border-2 border-dashed p-4">
                  <span className="data-label text-ink-faint">
                    Projeto da estação · ~{module.project.estimatedHours}h
                  </span>
                  <h3 className="text-lg">{module.project.title}</h3>
                  <p className="text-muted-foreground text-sm">{module.project.description}</p>
                  <Link
                    href={projectPath(`${track.slug}-${module.slug}`)}
                    className="text-brand-ink flex min-h-11 w-fit items-center text-sm font-semibold underline-offset-4 hover:underline"
                  >
                    Ver o projeto
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ol>

        <section className="border-border bg-card flex flex-col items-start gap-3 rounded-lg border p-5 sm:p-8">
          <h2 className="text-xl">Quer essa trilha no seu ritmo?</h2>
          <p className="text-muted-foreground">
            Responda até 6 perguntas e receba um roadmap com materiais gratuitos,
            exercícios e acompanhamento do progresso.
          </p>
          <TrackCta />
        </section>
      </main>
    </div>
  );
}
