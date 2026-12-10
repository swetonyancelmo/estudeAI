"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { confirmEmail, extractApiError } from "@/lib/auth/actions";

/** Link de confirmação de uma conta antiga. Exige estar logado na conta. */
function ConfirmEmail() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<{ status: "loading" | "ok" | "error"; message?: string }>(
    token ? { status: "loading" } : { status: "error", message: "O link está incompleto." },
  );
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    confirmEmail({ token })
      .then(() => setState({ status: "ok" }))
      .catch((error: unknown) =>
        setState({
          status: "error",
          message: extractApiError(error, "Não foi possível confirmar agora. Tente de novo."),
        }),
      );
  }, [token]);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-5 py-10 sm:px-10">
      {state.status === "loading" && (
        <p role="status" className="text-muted-foreground flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" />
          Confirmando seu e-mail…
        </p>
      )}
      {state.status === "ok" && (
        <>
          <h1>E-mail confirmado</h1>
          <p className="text-muted-foreground">Pronto. Os lembretes por e-mail já podem ser ligados.</p>
        </>
      )}
      {state.status === "error" && (
        <>
          <h1>Não deu para confirmar</h1>
          <p className="text-muted-foreground">{state.message}</p>
        </>
      )}
      {state.status !== "loading" && (
        <Link href="/conta" className="text-brand-ink font-semibold underline-offset-4 hover:underline">
          Voltar para a conta
        </Link>
      )}
    </div>
  );
}

export default function ConfirmEmailPage() {
  return (
    <Suspense>
      <ConfirmEmail />
    </Suspense>
  );
}
