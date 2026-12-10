import type { Metadata } from "next";
import { LinkHealth } from "@/components/admin/link-health";
import { ProductMetrics } from "@/components/admin/product-metrics";
import { ReportedShares } from "@/components/admin/reported-shares";

export const metadata: Metadata = {
  title: "Área interna",
  robots: { index: false, follow: false },
};

/** Área interna (ADMIN_EMAILS na API): saúde dos links. */
export default function AdminPage() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-5 py-10 sm:px-10">
      <header className="flex flex-col gap-2">
        <h1>Área interna</h1>
        <p className="text-muted-foreground">Visível só para administradores. Nada daqui aparece para quem estuda.</p>
      </header>
      <section aria-labelledby="metricas" className="flex flex-col gap-4">
        <h2 id="metricas">Funil do produto</h2>
        <ProductMetrics />
      </section>
      <section aria-labelledby="denuncias" className="flex flex-col gap-4">
        <h2 id="denuncias">Roadmaps denunciados</h2>
        <ReportedShares />
      </section>
      <section aria-labelledby="links" className="flex flex-col gap-4">
        <h2 id="links">Links dos materiais</h2>
        <LinkHealth />
      </section>
    </div>
  );
}
