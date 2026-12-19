import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PublicHeader } from "@/components/public/public-header";
import { TrackCta } from "@/components/public/track-cta";
import { fetchPublicProject } from "@/lib/public/api";
import { publicTrackLabel } from "@/lib/roadmaps/labels";
import { TRACK_CLASS } from "@/lib/roadmaps/track";
import { SITE_URL, projectPath, trackPath } from "@/lib/site";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await fetchPublicProject(slug);
  if (!project) return { title: "Projeto não encontrado", robots: { index: false, follow: false } };

  const title = `${project.title}: projeto de ${publicTrackLabel(project.trackSlug)} | estudeAI`;
  const url = `${SITE_URL}${projectPath(project.slug)}`;
  return {
    title,
    description: project.description,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title,
      description: project.description,
      siteName: "estudeAI",
      locale: "pt_BR",
    },
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = await fetchPublicProject(slug);
  if (!project) notFound();
  const area = publicTrackLabel(project.trackSlug);
  const { guide } = project;

  return (
    <div className={cn(TRACK_CLASS[project.area], "flex min-h-full flex-col")}>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <Link
          href={`/projetos?trilha=${project.area}`}
          className="text-muted-foreground hover:text-foreground -mb-4 flex min-h-11 w-fit items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Projetos de {area}
        </Link>

        <header className="border-border bg-card overflow-hidden rounded-lg border">
          <div className="bg-line h-2" aria-hidden="true" />
          <div className="flex flex-col gap-3 p-5 sm:p-8">
            <p className="data-label text-ink-faint">
              {area} · estação {project.stationNumber} · ~{project.estimatedHours}h
            </p>
            <h1>{project.title}</h1>
            <p className="text-muted-foreground">{project.description}</p>
            <Link
              href={`${trackPath(project.trackSlug)}#${project.moduleSlug}`}
              className="text-brand-ink flex min-h-11 w-fit items-center text-sm font-semibold underline-offset-4 hover:underline"
            >
              O que estudar antes: {project.moduleTitle}
            </Link>
          </div>
        </header>

        {guide ? (
          <>
            <section className="flex flex-col gap-3">
              <h2 className="text-xl">O que entregar</h2>
              <ul className="border-border bg-card flex flex-col rounded-lg border px-4">
                {guide.deliverables.map((item) => (
                  <li key={item} className="border-border flex items-start gap-3 border-b py-3 last:border-0">
                    <span className="bg-line mt-2 size-2 shrink-0 rounded-full" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-xl">Passo a passo</h2>
              {/* A linha numerada: cada passo é uma parada. */}
              <ol className="flex flex-col">
                {guide.steps.map((step, index) => (
                  <li key={step} className="flex gap-3 sm:gap-4">
                    <span className="flex w-7 shrink-0 flex-col items-center" aria-hidden="true">
                      <span className="border-line data-label flex size-7 shrink-0 items-center justify-center rounded-full border-2">
                        {index + 1}
                      </span>
                      {index < guide.steps.length - 1 && <span className="border-line w-0 flex-1 border-l-2" />}
                    </span>
                    <p className="min-w-0 flex-1 pt-0.5 pb-5 break-words">{step}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="text-xl">Como saber que terminou</h2>
              <p className="text-muted-foreground text-sm">
                Confira um por um. Se todos forem verdade, o projeto está pronto.
              </p>
              <ul className="border-line flex flex-col rounded-lg border-2 border-dashed px-4">
                {guide.doneWhen.map((item) => (
                  <li key={item} className="border-border flex items-start gap-3 border-b py-3 last:border-0">
                    <span className="border-input mt-0.5 size-5 shrink-0 rounded-sm border-2" aria-hidden="true" />
                    <span className="min-w-0 break-words">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <p className="border-border bg-card text-muted-foreground rounded-lg border p-5">
            O passo a passo deste projeto ainda está sendo escrito. A descrição
            acima já diz o que construir e o que ele exercita.
          </p>
        )}

        <section className="border-border flex flex-col items-start gap-3 border-t pt-8">
          <h2 className="text-xl">Chegue até este projeto com um roadmap</h2>
          <p className="text-muted-foreground max-w-2xl">
            Responda algumas perguntas e receba os tópicos na ordem certa, no seu ritmo.
          </p>
          <TrackCta />
        </section>
      </main>
    </div>
  );
}
