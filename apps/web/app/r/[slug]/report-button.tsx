"use client";

import { useState } from "react";
import { Flag } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

type State = "idle" | "sending" | "sent" | "error";

/**
 * V14 — "denunciar este roadmap". Só registra o aviso para a equipe revisar
 * na área interna; não despublica nada sozinho. Sem cookie, sem identificar
 * quem denunciou.
 */
export function ReportButton({ slug }: { slug: string }) {
  const [state, setState] = useState<State>("idle");

  async function report() {
    if (!window.confirm("Denunciar este roadmap por conteúdo impróprio ou enganoso? A equipe vai revisar.")) return;
    setState("sending");
    try {
      const response = await fetch(`${API_URL}/public/roadmaps/${encodeURIComponent(slug)}/report`, {
        method: "POST",
      });
      setState(response.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <p role="status" className="text-muted-foreground text-sm">
        Obrigado. A equipe vai revisar este roadmap.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => void report()}
        disabled={state === "sending"}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm underline-offset-2 hover:underline disabled:opacity-60"
      >
        <Flag className="size-3.5" aria-hidden="true" />
        {state === "sending" ? "Enviando..." : "Denunciar conteúdo"}
      </button>
      {state === "error" && (
        <p role="alert" className="text-destructive text-sm">
          Não deu para enviar agora. Tente de novo mais tarde.
        </p>
      )}
    </div>
  );
}
