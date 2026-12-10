import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { hasSessionCookie } from "@/lib/auth/session-cookie";
import { cn } from "@/lib/utils";

/** Chamada das páginas de trilha e projeto: cadastro ou, com sessão, o diagnóstico. */
export async function TrackCta() {
  const hasSession = await hasSessionCookie();
  return (
    <Link
      href={hasSession ? "/wizard" : "/register"}
      className={cn(buttonVariants({ size: "lg" }), "min-h-12 w-fit")}
    >
      Montar meu roadmap
      <ArrowRight className="size-5" />
    </Link>
  );
}
