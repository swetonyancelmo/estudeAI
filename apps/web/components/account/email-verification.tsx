"use client";

import { useState } from "react";
import { MailWarning } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { extractApiError, requestEmailConfirmation } from "@/lib/auth/actions";
import { useAuthStore } from "@/lib/auth/store";

/**
 * Conta criada antes da confirmação de e-mail existir: até confirmar, não
 * recebe lembretes. Some quando o e-mail já está confirmado.
 */
export function EmailVerification() {
  const user = useAuthStore((state) => state.user);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  if (!user || user.emailVerified) return null;

  async function send() {
    setSending(true);
    try {
      await requestEmailConfirmation();
      setSent(true);
    } catch (error) {
      toast.error(extractApiError(error, "Não deu para enviar agora. Tente de novo."));
    } finally {
      setSending(false);
    }
  }

  return (
    <Alert>
      <MailWarning />
      <AlertTitle>Confirme seu e-mail</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        {sent ? (
          <span>
            Mandamos um link para <strong className="break-all">{user.email}</strong>. Abra neste
            navegador, com a conta aberta.
          </span>
        ) : (
          <>
            <span>
              Precisamos confirmar que <strong className="break-all">{user.email}</strong> é seu
              antes de mandar lembretes.
            </span>
            <Button variant="outline" size="sm" onClick={() => void send()} disabled={sending}>
              {sending ? "Enviando…" : "Enviar link de confirmação"}
            </Button>
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
