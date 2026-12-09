"use client";

import { useState } from "react";
import { Check, Copy, Globe, Lock, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { RoadmapDetailDto } from "@estudeai/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AREA_LABELS } from "@/lib/roadmaps/labels";
import { useShareSettings, useUpdateShare } from "@/lib/roadmaps/share";
import { publicRoadmapUrl, shareLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * C1 — controle "Compartilhar". O roadmap nasce PRIVADO: a pessoa publica um
 * link somente leitura (slug aleatório) e pode despublicar a qualquer hora.
 * O diálogo diz com todas as letras o que a página pública mostra e o que não.
 */
export function ShareDialog({ roadmap }: { roadmap: RoadmapDetailDto }) {
  const [open, setOpen] = useState(false);
  const settings = useShareSettings(roadmap.id, open);
  const update = useUpdateShare(roadmap.id);
  const [copied, setCopied] = useState(false);

  const data = settings.data;
  const url = data?.slug ? publicRoadmapUrl(data.slug) : null;
  const area = AREA_LABELS[roadmap.targetArea];
  const shareText = data?.showProgress
    ? `Meu roadmap de ${area} no estudeAI: ${roadmap.progress.percent}% concluído.`
    : `Meu roadmap de estudos de ${area} no estudeAI.`;

  function save(isPublic: boolean, showProgress?: boolean) {
    update.mutate(
      { isPublic, showProgress },
      {
        onSuccess: (next) =>
          toast.success(next.isPublic ? "Roadmap publicado." : "Roadmap voltou a ser privado."),
      },
    );
  }

  async function copy() {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" size="sm" className="max-sm:h-11" />}
      >
        <Share2 className="size-4" />
        Compartilhar
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compartilhar roadmap</DialogTitle>
          <DialogDescription>
            Gera uma página pública, só de leitura, com a trilha, as estações, as
            etapas, as horas e os links dos materiais. Seu e-mail, seu nome e suas
            anotações nunca aparecem.
          </DialogDescription>
        </DialogHeader>

        {settings.isPending ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : settings.isError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-col items-start gap-3">
              Não deu para carregar o compartilhamento.
              <Button variant="outline" size="sm" onClick={() => void settings.refetch()}>
                Tentar de novo
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-col gap-5">
            <p className="flex items-center gap-2 font-medium" role="status">
              {data!.isPublic ? (
                <>
                  <Globe className="text-success-ink size-4" />
                  Público: qualquer pessoa com o link pode ver.
                </>
              ) : (
                <>
                  <Lock className="text-muted-foreground size-4" />
                  Privado: só você vê este roadmap.
                </>
              )}
            </p>

            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <Checkbox
                checked={data!.showProgress}
                disabled={update.isPending}
                onCheckedChange={(checked) => save(data!.isPublic, checked === true)}
              />
              Mostrar meu progresso (% concluído) na página pública
            </label>

            {data!.isPublic && url && (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <Input readOnly value={url} aria-label="Link público do roadmap" onFocus={(e) => e.currentTarget.select()} />
                  <Button variant="outline" onClick={() => void copy()} className="shrink-0">
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["LinkedIn", shareLinks(url, shareText).linkedin],
                      ["X", shareLinks(url, shareText).x],
                      ["WhatsApp", shareLinks(url, shareText).whatsapp],
                    ] as const
                  ).map(([label, href]) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-sm:h-11")}
                    >
                      {label}
                    </a>
                  ))}
                  <a href={url} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "max-sm:h-11")}>
                    Abrir página
                  </a>
                </div>
              </div>
            )}

            {update.isError && (
              <Alert variant="destructive">
                <AlertDescription>Não deu para salvar. Tente de novo.</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              {data!.isPublic ? (
                <Button variant="outline" disabled={update.isPending} onClick={() => save(false)}>
                  Despublicar
                </Button>
              ) : (
                <Button disabled={update.isPending} onClick={() => save(true)}>
                  <Globe className="size-4" />
                  Publicar e gerar link
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
