"use client";

import { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, type Resolver } from "react-hook-form";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractApiError } from "@/lib/auth/actions";
import { pendingMoment } from "@/lib/wizard/moments";

export interface AuthFormValues {
  email: string;
  password: string;
}

interface AuthFormProps {
  title: string;
  description: string;
  submitLabel: string;
  /** Texto do botão enquanto envia ("Entrando…"). */
  pendingLabel: string;
  resolver: Resolver<AuthFormValues>;
  onSubmit: (values: AuthFormValues) => Promise<void>;
  /** Depois do envio bem-sucedido. Sem ele, entra no app (login). */
  onSuccess?: (values: AuthFormValues) => void;
  passwordHint?: string;
  footer: React.ReactNode;
}

export function AuthForm({
  title,
  description,
  submitLabel,
  pendingLabel,
  resolver,
  onSubmit,
  onSuccess,
  passwordHint,
  footer,
}: AuthFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AuthFormValues>({ resolver });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(values);
      if (onSuccess) {
        onSuccess(values);
        return;
      }
      // Quem escolheu um momento na landing veio para montar o roadmap.
      router.replace(pendingMoment() ? "/wizard" : "/dashboard");
    } catch (error) {
      setFormError(extractApiError(error, "Não foi possível concluir. Tente novamente."));
    }
  });

  return (
    <div className="flex w-full max-w-sm flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1>{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
          {errors.email && (
            <p id="email-error" className="text-destructive text-sm">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            type="password"
            autoComplete={passwordHint ? "new-password" : "current-password"}
            aria-invalid={!!errors.password}
            aria-describedby="password-help"
            {...register("password")}
          />
          {errors.password ? (
            <p id="password-help" className="text-destructive text-sm">
              {errors.password.message}
            </p>
          ) : (
            passwordHint && (
              <p id="password-help" className="text-ink-faint text-sm">
                {passwordHint}
              </p>
            )
          )}
        </div>

        {formError && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" className="mt-1 w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
          {isSubmitting ? pendingLabel : submitLabel}
        </Button>
      </form>

      {/* useSearchParams exige Suspense numa página gerada no build. */}
      <Suspense>
        <GoogleSignIn />
      </Suspense>

      <p className="text-muted-foreground text-sm">{footer}</p>
    </div>
  );
}
