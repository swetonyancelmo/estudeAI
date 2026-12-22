import { Play } from "lucide-react";
import { TRACK_FACTS } from "@/lib/tracks/facts";
import { cn } from "@/lib/utils";

/**
 * O que a pessoa faz DEPOIS de receber o roadmap. Cada afirmação aqui
 * corresponde a algo que o produto já tem: sala de estudo (`TopicStudy`),
 * docs oficiais e quiz em todas as trilhas, desafios de código só onde
 * `TRACK_FACTS` diz que há, revisão espaçada (`ReviewService`) e o painel de
 * evolução (`RoadmapProgress`).
 */

const TABS = ["Materiais", "Exercícios", "Anotações"] as const;

const FEATURES = [
  {
    title: "Documentação oficial",
    description:
      "Cada tópico aponta para a documentação de quem faz a tecnologia. As páginas da MDN abrem dentro do próprio estudeAI.",
  },
  {
    title: "Quiz em cada tópico",
    description:
      "Perguntas de múltipla escolha, corrigidas na hora e com a explicação da resposta certa.",
  },
  {
    title: "Revisão espaçada",
    description:
      "As perguntas que você respondeu voltam depois de um intervalo, e as que você errou voltam antes.",
  },
  {
    title: "Painel de evolução",
    description:
      "Dias seguidos de estudo, horas por semana comparadas com a sua meta e acertos por módulo.",
  },
] as const;

export function StudyFeatures() {
  const { challenges } = TRACK_FACTS.frontend;

  return (
    <>
      <div className="flex max-w-2xl flex-col gap-3">
        <h2>Cada parada tem onde estudar</h2>
        <p className="text-muted-foreground text-lg">
          Ao abrir um tópico você entra na sala de estudo, com a aula em vídeo, a
          leitura, os exercícios e as suas anotações na mesma tela.
        </p>
      </div>

      <StudyRoomPreview />

      <dl className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {FEATURES.map((item) => (
          <Feature key={item.title} title={item.title}>
            {item.description}
          </Feature>
        ))}
        <Feature title="Desafios de código" className="track-frontend sm:col-span-2">
          {challenges} exercícios de JavaScript, DOM e React que você resolve no
          navegador, com testes que dizem se passou. Na trilha de Angular, os de
          JavaScript e DOM também estão lá.{" "}
          <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
            <span className="bg-line size-2.5 rounded-full" aria-hidden="true" />
            Por enquanto, só nas trilhas de Frontend.
          </span>
        </Feature>
      </dl>
    </>
  );
}

function Feature({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("border-border flex flex-col gap-1.5 border-t pt-4", className)}>
      <dt className="font-heading text-xl font-bold">{title}</dt>
      <dd className="text-muted-foreground max-w-xl">{children}</dd>
    </div>
  );
}

/** A sala de estudo em miniatura: vídeo de um lado, anotações do outro. */
function StudyRoomPreview() {
  return (
    <figure className="track-frontend mt-10 flex flex-col gap-3">
      <div
        role="img"
        aria-label="Exemplo da sala de estudo: um vídeo sobre Flexbox ao lado das anotações do tópico, com as abas Materiais, Exercícios e Anotações"
        className="border-border bg-card overflow-hidden rounded-lg border shadow-[0_3px_0_var(--border)]"
      >
        <div className="bg-line h-2" />
        <div className="grid grid-cols-1 gap-5 p-4 sm:p-6 md:grid-cols-[1.5fr_1fr]">
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex aspect-video bg-neutral-800 items-center justify-center rounded-md">
              <span className="bg-line flex size-14 items-center justify-center rounded-full text-white">
                <Play className="size-6 translate-x-0.5 fill-current" />
              </span>
            </div>
            <span className="font-heading text-xl font-bold">Flexbox na prática</span>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div className="border-border flex gap-4 border-b text-sm font-medium">
              {TABS.map((tab) => (
                <span
                  key={tab}
                  className={cn(
                    "-mb-px border-b-2 pb-2",
                    tab === "Anotações"
                      ? "border-line text-foreground"
                      : "text-muted-foreground border-transparent",
                  )}
                >
                  {tab}
                </span>
              ))}
            </div>
            <div className="border-input bg-background flex flex-1 flex-col gap-2 rounded-md border p-3 text-sm">
              <p>justify-content: eixo principal.</p>
              <p>align-items: eixo cruzado.</p>
              <p className="text-muted-foreground">
                Rever flex-wrap antes do projeto do módulo.
              </p>
            </div>
            <span className="data-label text-ink-faint">salvo automaticamente</span>
          </div>
        </div>
      </div>
      <figcaption className="text-ink-faint text-sm">
        Exemplo ilustrativo da sala de estudo.
      </figcaption>
    </figure>
  );
}
