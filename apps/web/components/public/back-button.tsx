"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Volta para a última parada dentro do app. Se a página foi aberta de fora
 * (aba nova, LinkedIn, README), não há para onde voltar no estudeAI: vai
 * para o `fallback`.
 */
export function BackButton({ fallback }: { fallback: string }) {
  const router = useRouter();

  function goBack() {
    if (previousIsInApp()) router.back();
    else router.push(fallback);
  }

  return (
    <Button variant="ghost" size="sm" className="max-sm:h-11" onClick={goBack}>
      <ArrowLeft className="size-4" />
      Voltar
    </Button>
  );
}

type NavigationLike = {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
};

/** A entrada anterior do histórico desta aba é uma página do estudeAI? */
function previousIsInApp(): boolean {
  const origin = window.location.origin;
  const navigation = (window as Window & { navigation?: NavigationLike }).navigation;
  if (navigation?.currentEntry) {
    const previous = navigation.entries()[navigation.currentEntry.index - 1];
    return previous?.url?.startsWith(origin) ?? false;
  }
  // Sem Navigation API: só confia num referrer do próprio site.
  return window.history.length > 1 && document.referrer.startsWith(origin);
}
