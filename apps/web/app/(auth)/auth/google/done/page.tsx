"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { refreshSession } from "@/lib/api/client";
import { useAuthStore } from "@/lib/auth/store";
import { pendingMoment } from "@/lib/wizard/moments";

/**
 * Chegada do login com Google. A API já gravou o cookie de refresh; aqui ele é
 * trocado pelo access token, como em qualquer recarregamento de página.
 */
export default function GoogleDonePage() {
  const router = useRouter();
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    void refreshSession().then((ok) => {
      if (ok) {
        router.replace(pendingMoment() ? "/wizard" : "/dashboard");
      } else if (useAuthStore.getState().status === "unavailable") {
        setUnavailable(true);
      } else {
        router.replace("/login?erro=google-falhou");
      }
    });
  }, [attempt, router]);

  if (unavailable) {
    return (
      <div className="flex w-full max-w-sm flex-col gap-4">
        <h1>Quase lá</h1>
        <p className="text-muted-foreground">
          O servidor não respondeu. Sua conta Google já foi confirmada.
        </p>
        <Button
          onClick={() => {
            setUnavailable(false);
            setAttempt((n) => n + 1);
          }}
        >
          Tentar de novo
        </Button>
      </div>
    );
  }

  return (
    <p role="status" className="text-muted-foreground flex items-center gap-2">
      <Loader2 className="size-4 animate-spin" />
      Entrando…
    </p>
  );
}
