"use client";

import { useState } from "react";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { unsubscribe } from "@/lib/notifications/api";

type State = "idle" | "sending" | "done" | "error";

/**
 * Pede um clique de confirmação em vez de descadastrar no GET: leitores de
 * link (antivírus, prévias) abrem URLs sozinhos e descadastrariam sem querer.
 */
export function UnsubscribeForm({ token }: { token: string }) {
  const [state, setState] = useState<State>("idle");

  if (!token) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          Link incompleto. Use o link do e-mail ou desative os lembretes em{" "}
          <Link href="/conta" className="underline">Sua conta</Link>.
        </AlertDescription>
      </Alert>
    );
  }

  if (state === "done") {
    return (
      <p role="status">
        Pronto: você não recebe mais lembretes por e-mail. Para voltar a receber,
        ligue de novo em <Link href="/conta" className="underline">Sua conta</Link>.
      </p>
    );
  }

  async function confirm() {
    setState("sending");
    try {
      await unsubscribe(token);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground">
        Você deixa de receber o lembrete de inatividade e o resumo semanal.
      </p>
      {state === "error" && (
        <Alert variant="destructive">
          <AlertDescription>Não deu para descadastrar agora. Tente de novo.</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void confirm()} disabled={state === "sending"} className="h-11">
          {state === "sending" ? "Descadastrando…" : "Descadastrar"}
        </Button>
        <Link href="/" className={buttonVariants({ variant: "ghost", className: "h-11" })}>
          Cancelar
        </Link>
      </div>
    </div>
  );
}
