"use client";

import { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { AuthForm } from "@/components/auth/auth-form";
import { registerSchema } from "@/lib/auth/schemas";
import { register } from "@/lib/auth/actions";

export default function RegisterPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <div className="flex w-full max-w-sm flex-col gap-4" role="status">
        <MailCheck className="text-brand size-8" aria-hidden="true" />
        <h1>Confira seu e-mail</h1>
        <p className="text-muted-foreground">
          Mandamos um link para <strong className="text-foreground break-all">{sentTo}</strong>.
          Abra o link e digite a senha que você acabou de escolher para criar a conta.
        </p>
        <p className="text-muted-foreground text-sm">
          Não chegou em alguns minutos? Olhe o spam ou{" "}
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="text-brand-ink font-semibold underline-offset-4 hover:underline"
          >
            tente de novo
          </button>
          . Se este e-mail já tem conta, o link que chega é para entrar.
        </p>
      </div>
    );
  }

  return (
    <AuthForm
      title="Criar conta"
      description="Leva um minuto. Depois são até 6 perguntas até o seu roadmap."
      submitLabel="Criar conta"
      pendingLabel="Criando conta…"
      resolver={zodResolver(registerSchema)}
      onSubmit={register}
      onSuccess={(values) => setSentTo(values.email.trim())}
      passwordHint="Mínimo de 8 caracteres. Evite senhas comuns e o seu e-mail."
      footer={
        <>
          <span className="block">
            Já tem conta?{" "}
            <Link href="/login" className="text-brand-ink font-semibold underline-offset-4 hover:underline">
              Entrar
            </Link>
          </span>
          {/* C4 / LGPD: aviso de coleta antes de criar a conta. */}
          <span className="text-muted-foreground mt-3 block text-xs">
            Guardamos seu e-mail, seu progresso e registros de uso sem dados sensíveis
            (ex.: cadastro, etapas concluídas, dias de acesso) para o app funcionar e
            melhorar. Nada de anúncio nem venda de dados.{" "}
            <Link href="/privacidade" className="underline underline-offset-2">
              Como tratamos seus dados
            </Link>
          </span>
        </>
      }
    />
  );
}
