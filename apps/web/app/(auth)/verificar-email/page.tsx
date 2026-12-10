"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { confirmSignup, extractApiError } from "@/lib/auth/actions";
import { confirmSignupSchema } from "@/lib/auth/schemas";
import { pendingMoment } from "@/lib/wizard/moments";

/**
 * Link do e-mail de cadastro. A senha é pedida de novo de propósito: se outra
 * pessoa cadastrou este e-mail, o link dela não cria conta com a senha dela.
 */
function ConfirmSignupForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ password: string }>({ resolver: zodResolver(confirmSignupSchema) });

  if (!token) {
    return (
      <div className="flex w-full max-w-sm flex-col gap-4">
        <h1>Link incompleto</h1>
        <p className="text-muted-foreground">
          Abra o link inteiro que chegou no seu e-mail, ou{" "}
          <Link href="/register" className="text-brand-ink font-semibold underline-offset-4 hover:underline">
            faça o cadastro de novo
          </Link>
          .
        </p>
      </div>
    );
  }

  const submit = handleSubmit(async ({ password }) => {
    setFormError(null);
    try {
      await confirmSignup({ token, password });
      router.replace(pendingMoment() ? "/wizard" : "/dashboard");
    } catch (error) {
      setFormError(extractApiError(error, "Não foi possível criar a conta. Tente novamente."));
    }
  });

  return (
    <div className="flex w-full max-w-sm flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1>Criar sua conta</h1>
        <p className="text-muted-foreground">
          E-mail confirmado. Digite a senha que você escolheu no cadastro para entrar.
        </p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
          {errors.password && (
            <p id="password-error" className="text-destructive text-sm">
              {errors.password.message}
            </p>
          )}
        </div>
        {formError && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
          {isSubmitting ? "Criando conta…" : "Criar conta e entrar"}
        </Button>
      </form>
      <p className="text-muted-foreground text-sm">
        Não lembra a senha?{" "}
        <Link href="/register" className="text-brand-ink font-semibold underline-offset-4 hover:underline">
          Cadastre de novo
        </Link>{" "}
        e use o link mais recente.
      </p>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <ConfirmSignupForm />
    </Suspense>
  );
}
