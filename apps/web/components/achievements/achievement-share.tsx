"use client";

import { useState } from "react";
import { Check, Copy, FileDown } from "lucide-react";
import type { PublicAchievementDto } from "@estudeai/shared-types";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { achievementUrl, completionPdfPath, readmeMarkdown } from "@/lib/achievements/format";
import { shareLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

/** LinkedIn (link padrão de compartilhar) e o snippet do README. */
export function AchievementShare({ achievement }: { achievement: PublicAchievementDto }) {
  const [copied, setCopied] = useState<"link" | "md" | null>(null);
  const url = achievementUrl(achievement.code);
  const markdown = readmeMarkdown(achievement);

  async function copy(text: string, what: "link" | "md") {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <a
          href={shareLinks(url, "").linkedin}
          target="_blank"
          rel="noreferrer"
          className={cn(buttonVariants(), "max-sm:h-11")}
        >
          Compartilhar no LinkedIn
        </a>
        <Button variant="outline" className="max-sm:h-11" onClick={() => void copy(url, "link")}>
          {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied === "link" ? "Link copiado" : "Copiar link"}
        </Button>
        {achievement.kind === "roadmap" && (
          <a
            href={completionPdfPath(achievement.code)}
            download
            className={cn(buttonVariants({ variant: "outline" }), "max-sm:h-11")}
          >
            <FileDown className="size-4" />
            Baixar PDF
          </a>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="readme-snippet">Badge para o README do GitHub (Markdown)</Label>
        <Textarea
          id="readme-snippet"
          readOnly
          rows={3}
          value={markdown}
          className="font-mono text-xs"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div>
          <Button variant="outline" size="sm" className="max-sm:h-11" onClick={() => void copy(markdown, "md")}>
            {copied === "md" ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied === "md" ? "Copiado" : "Copiar Markdown"}
          </Button>
        </div>
      </div>
    </div>
  );
}
