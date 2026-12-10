"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { TARGET_AREAS, type TargetArea } from "@estudeai/shared-types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { README_TEMPLATES } from "@/lib/portfolio/readme-templates";
import { AREA_LABELS } from "@/lib/roadmaps/labels";

export function ReadmeTemplates() {
  return (
    <Tabs defaultValue={TARGET_AREAS[0]} className="gap-4">
      <TabsList>
        {TARGET_AREAS.map((area) => (
          <TabsTrigger key={area} value={area} className="max-sm:flex-1 max-sm:px-1">
            {AREA_LABELS[area]}
          </TabsTrigger>
        ))}
      </TabsList>
      {TARGET_AREAS.map((area) => (
        <TabsContent key={area} value={area}>
          <Template area={area} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function Template({ area }: { area: TargetArea }) {
  const [copied, setCopied] = useState(false);
  const text = README_TEMPLATES[area];

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }

  return (
    <div className="border-border bg-card overflow-hidden rounded-lg border">
      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
        <span className="data-label text-ink-faint">README.md · {AREA_LABELS[area]}</span>
        <Button variant="outline" onClick={() => void copy()}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          <span aria-live="polite">{copied ? "Copiado" : "Copiar modelo"}</span>
        </Button>
      </div>
      {/* Quebra as linhas longas: no celular, nada de rolar para o lado. */}
      <pre
        tabIndex={0}
        aria-label={`Modelo de README de ${AREA_LABELS[area]}`}
        className="max-h-96 overflow-y-auto p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap"
      >
        {text}
      </pre>
    </div>
  );
}
