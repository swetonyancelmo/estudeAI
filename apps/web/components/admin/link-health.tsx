"use client";

import type { LinkReportItemDto } from "@estudeai/shared-types";
import { Skeleton } from "@/components/ui/skeleton";
import { useLinkReport } from "@/lib/admin/api";
import { AdminError } from "./admin-state";

const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/**
 * A.5 + B.3 — saúde dos links: totais, indicador por trilha (o que pede
 * revisão antes de decidir despublicar) e a lista de quebrados e sem
 * confirmação. Interno: só quem está em ADMIN_EMAILS chega aqui.
 */
export function LinkHealth() {
  const report = useLinkReport();

  if (report.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando relatório de links">
        <Skeleton className="h-24 w-full rounded-lg" />
        <Skeleton className="h-48 w-full rounded-lg" />
      </div>
    );
  }
  if (report.isError) return <AdminError error={report.error} onRetry={() => void report.refetch()} />;

  const { totals, byTrack, broken, unknown, lastCheckedAt } = report.data;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted-foreground text-sm">
        {lastCheckedAt
          ? `Última checagem: ${dateTime.format(new Date(lastCheckedAt))}. Links quebrados ficam ocultos para os usuários.`
          : "Nenhuma checagem rodou ainda. Rode pnpm --filter api links:check ou espere a tarefa diária."}
      </p>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(
          [
            ["Links", totals.urls],
            ["OK", totals.ok],
            ["Quebrados", totals.broken],
            ["Sem confirmação", totals.unknown],
            ["Não checados", totals.unchecked],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="border-border bg-card rounded-lg border p-4">
            <dt className="data-label text-ink-faint">{label}</dt>
            <dd className="font-heading text-2xl font-extrabold">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="por-trilha" className="flex flex-col gap-3">
        <h2 id="por-trilha" className="text-lg">
          Por trilha
        </h2>
        <div className="border-border overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[36rem] text-sm">
            <caption className="sr-only">Saúde dos links do catálogo de cada trilha</caption>
            <thead className="bg-muted text-left">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Trilha</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Links</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Quebrados</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Sem confirmação</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Não checados</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Revisar</th>
              </tr>
            </thead>
            <tbody>
              {byTrack.map((track) => (
                <tr key={track.slug} className="border-border border-t">
                  <th scope="row" className="px-3 py-2 text-left font-medium">{track.title}</th>
                  <td className="px-3 py-2 text-right tabular-nums">{track.total}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{track.broken}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{track.unknown}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{track.unchecked}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {track.needsReview}
                    <span className="text-ink-faint font-normal">
                      {" "}
                      ({percent.format(track.total > 0 ? track.needsReview / track.total : 0)})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <LinkList title="Quebrados (ocultos para os usuários)" items={broken} />
      <LinkList title="Sem confirmação (revisar)" items={unknown} />
    </div>
  );
}

function LinkList({ title, items }: { title: string; items: LinkReportItemDto[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg">
        {title} · {items.length}
      </h2>
      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nenhum.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.url} className="border-border bg-card flex flex-col gap-1 rounded-lg border p-3 text-sm">
              <a href={item.url} target="_blank" rel="noreferrer" className="text-brand-ink font-medium break-all underline-offset-2 hover:underline">
                {item.url}
              </a>
              <span className="text-muted-foreground">
                {item.reason ?? "—"} · HTTP {item.httpStatus ?? "—"} · {dateTime.format(new Date(item.checkedAt))}
              </span>
              <span className="text-muted-foreground">
                {item.usedIn.length > 0
                  ? item.usedIn.map((use) => `${use.track} › ${use.topic}`).join("; ")
                  : "Só em roadmaps antigos"}
                {` · ${item.roadmapCopies} ${item.roadmapCopies === 1 ? "cópia" : "cópias"} em roadmaps`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
