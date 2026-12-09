"use client";

import type { RateDto } from "@estudeai/shared-types";
import { Skeleton } from "@/components/ui/skeleton";
import { useProductMetrics } from "@/lib/admin/api";
import { AdminError } from "./admin-state";

const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium" });
const pct = (value: number) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

function RateTile({ label, hint, value }: { label: string; hint: string; value: RateDto }) {
  return (
    <div className="border-border bg-card flex flex-col gap-1 rounded-lg border p-4">
      <dt className="data-label text-ink-faint">{label}</dt>
      <dd className="font-heading text-2xl font-extrabold">
        {value.percent === null ? "—" : pct(value.percent)}
      </dd>
      <dd className="text-muted-foreground text-sm">
        {value.base === 0 ? "Ainda sem base para medir" : `${value.count} de ${value.base}`} · {hint}
      </dd>
    </div>
  );
}

/**
 * C4 — funil a partir da tabela própria de eventos. Sem dado pessoal: só
 * contagens. Retorno conta dias com acesso (login ou abertura do app).
 */
export function ProductMetrics() {
  const metrics = useProductMetrics();

  if (metrics.isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-3" aria-busy="true" aria-label="Carregando métricas">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-lg" />
        ))}
      </div>
    );
  }
  if (metrics.isError) return <AdminError error={metrics.error} onRetry={() => void metrics.refetch()} />;

  const m = metrics.data;
  if (m.signups === 0 && m.shareOpens.total === 0) {
    return (
      <p className="text-muted-foreground">
        Nenhum evento ainda. A contagem começa no primeiro cadastro depois desta versão.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        {m.signups} {m.signups === 1 ? "cadastro" : "cadastros"}
        {m.since && ` desde ${date.format(new Date(m.since))}`}. Contas anteriores aos eventos não entram.
      </p>
      <dl className="grid gap-3 sm:grid-cols-3">
        <RateTile label="Concluem a 1ª etapa" hint="dos cadastrados" value={m.firstTopicCompleted} />
        <RateTile label="Voltam na semana 2" hint="cadastro há 14+ dias, acesso entre o 7º e o 13º dia" value={m.returnedWeek2} />
        <RateTile label="Publicam o roadmap" hint="de quem criou roadmap" value={m.publishedRoadmap} />
        <RateTile label="Criam roadmap" hint="dos cadastrados" value={m.createdRoadmap} />
        <RateTile label="Voltam no dia 2" hint="cadastro há 2+ dias, acesso no dia seguinte" value={m.returnedDay2} />
        <div className="border-border bg-card flex flex-col gap-1 rounded-lg border p-4">
          <dt className="data-label text-ink-faint">Links públicos abertos</dt>
          <dd className="font-heading text-2xl font-extrabold">{m.shareOpens.total}</dd>
          <dd className="text-muted-foreground text-sm">{m.shareOpens.last30Days} nos últimos 30 dias</dd>
        </div>
      </dl>
    </div>
  );
}
