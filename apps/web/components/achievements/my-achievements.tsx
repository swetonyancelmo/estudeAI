"use client";

import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyAchievements } from "@/lib/achievements/api";
import { achievementPath, achievementTitle } from "@/lib/achievements/format";
import { formatCreatedAt } from "@/lib/roadmaps/labels";

/** C3 — conquistas da conta, cada uma com a página pública. */
export function MyAchievements() {
  const query = useMyAchievements();

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Alert variant="destructive">
        <AlertDescription className="flex flex-col items-start gap-3">
          Não deu para carregar suas conquistas.
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            Tentar de novo
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  if (query.data.length === 0) {
    return (
      <p className="text-muted-foreground">
        Conclua todas as etapas de uma estação para ganhar a primeira.
      </p>
    );
  }
  return (
    <ul className="border-border bg-card divide-border divide-y rounded-lg border">
      {query.data.map((achievement) => (
        <li key={achievement.code}>
          <Link
            href={achievementPath(achievement.code)}
            className="hover:bg-muted/50 flex min-h-12 items-center gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
          >
            <BadgeCheck className="text-muted-foreground size-5 shrink-0" aria-hidden="true" />
            <span className="flex-1 font-medium">{achievementTitle(achievement)}</span>
            <span className="data-label text-ink-faint shrink-0">
              {formatCreatedAt(achievement.completedAt)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
