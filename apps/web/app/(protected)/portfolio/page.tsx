import Link from "next/link";
import { PortfolioChecklist } from "@/components/portfolio/checklist";
import { ReadmeTemplates } from "@/components/portfolio/readme-templates";

/** O que conferir antes de mostrar um projeto, e um README para começar. */
export default function PortfolioPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-5 py-10 sm:px-10 sm:py-14">
      <header className="flex flex-col gap-2">
        <h1>Portfólio</h1>
        <p className="text-muted-foreground">
          Confira estes pontos antes de mostrar um projeto para alguém. Precisa de
          ideia?{" "}
          <Link href="/projetos" className="text-brand-ink font-semibold underline underline-offset-4">
            Veja os projetos das trilhas
          </Link>
          .
        </p>
      </header>

      <section aria-labelledby="checklist" className="flex flex-col gap-4">
        <h2 id="checklist" className="text-xl">
          Checklist do projeto
        </h2>
        <PortfolioChecklist />
      </section>

      <section aria-labelledby="readme" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="readme" className="text-xl">
            Modelos de README
          </h2>
          <p className="text-muted-foreground text-sm">
            Copie, cole no seu repositório e troque o que está entre colchetes.
          </p>
        </div>
        <ReadmeTemplates />
      </section>
    </div>
  );
}
