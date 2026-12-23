import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import { PublicHeader } from "@/components/public/public-header";
import { TrackCta } from "@/components/public/track-cta";
import { fetchPublicTracks } from "@/lib/public/api";
import { TRACK_CLASS } from "@/lib/roadmaps/track";
import { SITE_URL, trackPath } from "@/lib/site";
import { cn } from "@/lib/utils";

const TITLE = "Trilhas de programação: Frontend, Backend, Fullstack e DevOps | estudeAI";
const DESCRIPTION =
  "Veja módulo por módulo o que estudar em cada trilha, com horas estimadas e um projeto prático em cada etapa.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/trilhas` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/trilhas`,
    title: TITLE,
    description: DESCRIPTION,
    siteName: "estudeAI",
    locale: "pt_BR",
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default async function TracksPage() {
  // O catálogo vem da API: renderiza por requisição, nunca no build.
  await connection();
  const tracks = await fetchPublicTracks();

  return (
    <div className="flex min-h-full flex-col">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
        <div className="flex flex-col gap-3">
          <h1>Trilhas de estudo</h1>
          <p className="text-muted-foreground max-w-2xl text-lg">
            São quatro áreas no mapa. O Frontend tem React e Angular, e o
            Backend tem Node.js, Java, Python e C#. Abra uma trilha para ver
            todos os módulos, tópicos e projetos antes de criar a sua conta.
          </p>
        </div>

        <ul className="flex flex-col gap-4">
          {tracks.map((track) => (
            <li key={track.slug}>
              <Link
                href={trackPath(track.slug)}
                className={cn(
                  TRACK_CLASS[track.area],
                  "group border-border bg-card flex overflow-hidden rounded-lg border transition-shadow hover:shadow-[0_3px_0_var(--border)]",
                )}
              >
                <span className="bg-line w-2 shrink-0" aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col gap-2 p-5">
                  <span className="flex items-center justify-between gap-3">
                    <h2 className="text-xl">{track.title}</h2>
                    <ArrowRight
                      className="text-brand-ink size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-muted-foreground">{track.description}</span>
                  <span className="data-label text-ink-faint">
                    {track.moduleCount} estações · {track.topicCount} paradas ·{" "}
                    {track.projectCount} projetos · ~{track.totalHours}h
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <section className="border-border flex flex-col items-start gap-3 border-t pt-8">
          <h2 className="text-xl">Não sabe qual escolher?</h2>
          <p className="text-muted-foreground max-w-2xl">
            Responda algumas perguntas e o estudeAI indica a trilha e monta o seu
            roadmap no tamanho do tempo que você tem.
          </p>
          <TrackCta />
        </section>
      </main>
    </div>
  );
}
