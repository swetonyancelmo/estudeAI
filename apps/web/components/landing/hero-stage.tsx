"use client";

import { useState } from "react";
import type { EntryMoment } from "@estudeai/shared-types";
import { EntryMoments } from "@/components/landing/entry-moments";
import { HeroPreview } from "@/components/landing/hero-preview";

/**
 * As duas colunas do hero. Existe só para as opções e o card dividirem o
 * momento em destaque; o título e o texto chegam do servidor em `children`.
 */
export function HeroStage({ children }: { children: React.ReactNode }) {
  const [hovered, setHovered] = useState<EntryMoment | null>(null);
  const [focused, setFocused] = useState<EntryMoment | null>(null);

  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pt-10 pb-16 sm:px-10 sm:pt-16 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
      <div className="flex flex-col items-start gap-7">
        {children}
        <EntryMoments onHover={setHovered} onFocus={setFocused} />
      </div>

      <HeroPreview moment={hovered ?? focused} />
    </section>
  );
}
