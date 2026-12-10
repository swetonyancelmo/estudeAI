import { cookies } from "next/headers";
import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { BackButton } from "@/components/public/back-button";
import { buttonVariants } from "@/components/ui/button";
import { AUTH_FLAG_COOKIE } from "@/lib/auth/flag-cookie";
import { cn } from "@/lib/utils";

/**
 * Cabeçalho das páginas públicas (conquista e roadmap compartilhado). Visitante
 * vê o convite para montar o roadmap; quem tem sessão volta para onde estava
 * e a marca leva ao painel, não à landing.
 */
export async function PublicHeader() {
  const hasSession = (await cookies()).has(AUTH_FLAG_COOKIE);

  return (
    <header className="border-border bg-card flex items-center justify-between gap-3 border-b px-5 py-2 sm:px-10">
      <Wordmark href={hasSession ? "/dashboard" : "/"} />
      {hasSession ? (
        <div className="flex items-center gap-2">
          <BackButton fallback="/dashboard" />
          <Link href="/dashboard" className={cn(buttonVariants({ size: "sm" }), "max-sm:h-11")}>
            Meus roadmaps
          </Link>
        </div>
      ) : (
        <Link href="/register" className={cn(buttonVariants({ size: "sm" }), "max-sm:h-11")}>
          Montar meu roadmap
        </Link>
      )}
    </header>
  );
}
