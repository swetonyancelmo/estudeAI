"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { TRACK_CATALOG, type TrackCatalogEntry, type TrackSlug } from "@estudeai/shared-types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { README_TEMPLATES } from "@/lib/portfolio/readme-templates";

/** Um modelo por trilha publicada, na ordem do catálogo. */
const TRACKS = TRACK_CATALOG.filter((track) => track.published);

export function ReadmeTemplates() {
  return (
    <Tabs defaultValue={TRACKS[0].slug} className="gap-4">
      {/* Uma aba por trilha, e elas não cabem numa linha só: a lista quebra em mais linhas em vez de rolar para o lado, onde a última aba ficava cortada e escondida. */}
      <TabsList className="flex-wrap justify-start">
        {TRACKS.map((track) => (
          <TabsTrigger key={track.slug} value={track.slug} className="flex-none">
            {track.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {TRACKS.map((track) => (
        <TabsContent key={track.slug} value={track.slug}>
          <Template track={track} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

function Template({ track }: { track: TrackCatalogEntry }) {
  const [copied, setCopied] = useState(false);
  const text = README_TEMPLATES[track.slug as TrackSlug];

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
        <span className="data-label text-ink-faint">README.md · {track.label}</span>
        <Button variant="outline" onClick={() => void copy()}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          <span aria-live="polite">{copied ? "Copiado" : "Copiar modelo"}</span>
        </Button>
      </div>
      {/* Quebra as linhas longas: no celular, nada de rolar para o lado. */}
      <pre
        tabIndex={0}
        aria-label={`Modelo de README de ${track.label}`}
        className="max-h-96 overflow-y-auto p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap"
      >
        {text}
      </pre>
    </div>
  );
}
