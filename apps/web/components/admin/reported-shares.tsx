"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useReportedShares, useUnpublishShare } from "@/lib/admin/api";
import { publicRoadmapPath } from "@/lib/site";
import { AdminError } from "./admin-state";

const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/**
 * V14 — roadmaps públicos que receberam denúncia. A decisão é humana:
 * abrir o link, conferir o texto e, se for o caso, despublicar.
 */
export function ReportedShares() {
  const reported = useReportedShares();
  const unpublish = useUnpublishShare();

  if (reported.isPending) {
    return <Skeleton className="h-24 w-full rounded-lg" aria-busy="true" aria-label="Carregando denúncias" />;
  }
  if (reported.isError) return <AdminError error={reported.error} onRetry={() => void reported.refetch()} />;

  if (reported.data.length === 0) {
    return <p className="text-muted-foreground text-sm">Nenhuma denúncia em roadmaps que seguem públicos.</p>;
  }

  return (
    <ul className="flex flex-col gap-2">
      {reported.data.map((item) => (
        <li
          key={item.slug}
          className="border-border bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm"
        >
          <div className="flex flex-col gap-1">
            <a
              href={publicRoadmapPath(item.slug)}
              target="_blank"
              rel="noreferrer"
              className="text-brand-ink font-medium break-all underline-offset-2 hover:underline"
            >
              {publicRoadmapPath(item.slug)}
            </a>
            <span className="text-muted-foreground">
              {item.reports} {item.reports === 1 ? "denúncia" : "denúncias"} · última em{" "}
              {dateTime.format(new Date(item.lastReportedAt))}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={unpublish.isPending && unpublish.variables === item.slug}
            onClick={() => {
              if (window.confirm("Despublicar este roadmap? O link deixa de funcionar até o dono publicar de novo.")) {
                unpublish.mutate(item.slug);
              }
            }}
          >
            Despublicar
          </Button>
        </li>
      ))}
      {unpublish.isError && (
        <li role="alert" className="text-destructive text-sm">
          Não deu para despublicar. Tente de novo.
        </li>
      )}
    </ul>
  );
}
