"use client";

import { AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { PORTFOLIO_CHECKLIST } from "@estudeai/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortfolioChecklist, useTogglePortfolioItem } from "@/lib/portfolio/api";
import { cn } from "@/lib/utils";

export function PortfolioChecklist() {
  const checklist = usePortfolioChecklist();
  const toggle = useTogglePortfolioItem(() =>
    toast.error("Não foi possível salvar. Tente de novo.", { id: "portfolio-error" }),
  );

  if (checklist.isPending) {
    return <Skeleton className="h-96 w-full rounded-lg" aria-busy="true" />;
  }
  if (checklist.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>Não foi possível carregar seu checklist.</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => void checklist.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  const done = new Set(checklist.data.completed);
  const total = PORTFOLIO_CHECKLIST.length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <p className="data-label text-ink-faint" aria-live="polite">
          {done.size === total
            ? "Tudo conferido"
            : `${done.size} de ${total} conferidos`}
        </p>
        <Progress value={Math.round((done.size / total) * 100)} aria-label="Itens conferidos" />
      </div>

      <ul className="border-border bg-card flex flex-col rounded-lg border px-4">
        {PORTFOLIO_CHECKLIST.map((item) => {
          const checked = done.has(item.id);
          return (
            <li key={item.id} className="border-border border-b last:border-0">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 py-3">
                <Checkbox
                  className="mt-0.5"
                  checked={checked}
                  onCheckedChange={(next) => toggle.mutate({ id: item.id, done: next })}
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className={cn("font-medium", checked && "text-muted-foreground line-through")}>
                    {item.title}
                  </span>
                  <span className="text-muted-foreground text-sm break-words">{item.hint}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
