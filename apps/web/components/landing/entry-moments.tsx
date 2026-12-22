"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { EntryMoment } from "@estudeai/shared-types";
import { api } from "@/lib/api/client";
import { hasAuthFlag } from "@/lib/auth/flag-cookie";
import { MOMENTS, saveMoment } from "@/lib/wizard/moments";

/**
 * As três portas de entrada do hero, desenhadas como paradas de uma linha.
 * Quem não tem conta vai para o cadastro; quem já tem sessão, direto para o
 * diagnóstico.
 */
export function EntryMoments({
  onHover,
  onFocus,
}: {
  /** Opção sob o mouse; `null` quando ele sai da lista. No toque, não dispara. */
  onHover: (id: EntryMoment | null) => void;
  /** Opção com foco de teclado; `null` quando o foco sai da lista. */
  onFocus: (id: EntryMoment | null) => void;
}) {
  const router = useRouter();

  function choose(event: React.MouseEvent, id: EntryMoment) {
    saveMoment(id);
    // Medir é secundário: falha aqui não atrapalha a navegação.
    void api.post("/events/entry-moment", { moment: id }).catch(() => {});
    // O proxy mandaria quem tem sessão do /register para o dashboard.
    if (hasAuthFlag() && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault();
      router.push("/wizard");
    }
  }

  return (
    <nav aria-labelledby="momento" className="flex w-full max-w-xl flex-col gap-3">
      <p id="momento" className="font-semibold">
        Em que momento você está?
      </p>
      {/* A saída é da lista, não do item: assim o vão entre as opções não pisca. */}
      <ul
        className="flex flex-col gap-2.5"
        onPointerLeave={() => onHover(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) onFocus(null);
        }}
      >
        {MOMENTS.map((moment) => (
          <li key={moment.id}>
            <Link
              href="/register"
              onClick={(event) => choose(event, moment.id)}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") onHover(moment.id);
              }}
              onFocus={(event) => {
                // O toque também foca o link, mas sem `:focus-visible`.
                if (event.currentTarget.matches(":focus-visible")) onFocus(moment.id);
              }}
              className="group border-input bg-card hover:border-foreground flex min-h-16 items-center gap-3.5 rounded-lg border px-4 py-3 transition-[border-color,box-shadow] hover:shadow-[0_3px_0_var(--border)]"
            >
              <span
                className="border-brand group-hover:bg-brand size-4 shrink-0 rounded-full border-[3px] transition-colors"
                aria-hidden="true"
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-heading text-lg font-bold">{moment.label}</span>
                <span className="text-muted-foreground text-sm">{moment.hint}</span>
              </span>
              <ArrowRight
                className="text-brand-ink size-5 shrink-0 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
      <p className="data-label text-ink-faint">grátis · ~2 min · você pode mudar as respostas</p>
    </nav>
  );
}
