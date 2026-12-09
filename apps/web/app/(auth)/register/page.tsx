"use client";

import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { AuthForm } from "@/components/auth/auth-form";
import { registerSchema } from "@/lib/auth/schemas";
import { register } from "@/lib/auth/actions";

export default function RegisterPage() {
  return (
    <AuthForm
      title="Criar conta"
      description="Leva um minuto. Depois são até 6 perguntas até o seu roadmap."
      submitLabel="Criar conta"
      pendingLabel="Criando conta…"
      resolver={zodResolver(registerSchema)}
      onSubmit={register}
      passwordHint="Mínimo de 8 caracteres."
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
