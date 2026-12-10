import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { hasSessionCookie } from "@/lib/auth/session-cookie";
import { cn } from "@/lib/utils";

/** Convite ao fim das páginas públicas; some para quem já tem conta. */
export async function SignupInvite() {
  if (await hasSessionCookie()) return null;
  return (
    <section className="border-border bg-card flex flex-col items-start gap-3 rounded-lg border p-5 sm:p-8">
      <h2 className="text-xl">Monte o seu roadmap</h2>
      <p className="text-muted-foreground">
        Responda até 6 perguntas e receba uma trilha de Frontend, Backend, Fullstack ou DevOps
        no seu ritmo, com materiais gratuitos para cada etapa.
      </p>
      <Link href="/register" className={cn(buttonVariants({ size: "lg" }), "min-h-12")}>
        Montar meu roadmap
        <ArrowRight className="size-5" />
      </Link>
    </section>
  );
}
