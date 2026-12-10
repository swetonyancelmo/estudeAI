"use client";

import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import type { GoogleAuthErrorCode } from "@estudeai/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { API_URL } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** Desligado até as credenciais existirem na API (ver GOOGLE_CLIENT_ID). */
const ENABLED = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

const MESSAGES: Record<GoogleAuthErrorCode, string> = {
  "google-cancelado": "O login com Google foi cancelado. Nada mudou na sua conta.",
  "google-email":
    "O Google não confirmou que esse e-mail é seu. Verifique o e-mail na sua conta Google ou entre com senha.",
  "google-conta":
    "Esse e-mail já está ligado a outra conta Google. Entre com a conta Google usada antes.",
  "google-falhou": "Não foi possível entrar com Google. Tente novamente.",
};

/** Botão "Continuar com Google" e o motivo, quando a volta do Google falha. */
export function GoogleSignIn() {
  const code = useSearchParams().get("erro");
  if (!ENABLED) return null;
  const message =
    code && Object.hasOwn(MESSAGES, code) ? MESSAGES[code as GoogleAuthErrorCode] : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="text-ink-faint flex items-center gap-3 text-sm" aria-hidden="true">
        <span className="bg-border h-px flex-1" />
        ou
        <span className="bg-border h-px flex-1" />
      </div>

      {message && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {/* Navegação de página inteira: o OAuth é feito por redirecionamento. */}
      <a href={`${API_URL}/auth/google`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
        <GoogleMark />
        Continuar com Google
      </a>

      <p className="text-muted-foreground text-xs">
        Se já existe uma conta com o mesmo e-mail, entrar com Google desativa a senha
        antiga e encerra as sessões abertas.
      </p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" className="size-4" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.59C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}
