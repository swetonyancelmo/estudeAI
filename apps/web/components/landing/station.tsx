import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Marcador de tópico (parada), igual ao do produto, sem interação. */
export function Station({ done }: { done: boolean }) {
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full border-2",
        done ? "border-line bg-line text-white" : "border-input bg-card",
      )}
    >
      {done && <Check className="size-3.5" strokeWidth={3.5} />}
    </span>
  );
}
