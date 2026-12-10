import type { PublicAchievementDto } from "@estudeai/shared-types";
import { AREA_LABELS } from "@/lib/roadmaps/labels";
import { SITE_URL } from "@/lib/site";

export const achievementPath = (code: string) => `/conquista/${code}`;
export const achievementUrl = (code: string) => `${SITE_URL}${achievementPath(code)}`;
export const badgeUrl = (code: string) => `${SITE_URL}${achievementPath(code)}/badge`;

/** "Estação 2 concluída: APIs REST" ou "Trilha Backend concluída". */
export function achievementTitle(a: PublicAchievementDto): string {
  return a.kind === "station"
    ? `Estação ${a.stationNumber} concluída: ${a.stationTitle}`
    : `Trilha ${AREA_LABELS[a.targetArea]} concluída`;
}

/** Data no fuso do Brasil: a página é renderizada no servidor. */
export function achievementDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

/** Texto do lado direito do badge: % na estação, "concluída" na rota. */
export function badgeMessage(a: Pick<PublicAchievementDto, "kind" | "targetArea" | "percent">): string {
  const area = AREA_LABELS[a.targetArea];
  return a.kind === "roadmap" ? `${area} concluída` : `${area} ${a.percent}%`;
}

/** Snippet para o README do GitHub: badge com link para a verificação. */
export function readmeMarkdown(a: PublicAchievementDto): string {
  return `[![estudeAI: ${badgeMessage(a)}](${badgeUrl(a.code)})](${achievementUrl(a.code)})`;
}

/** PDF de conclusão: só para conquista de rota inteira. */
export const completionPdfPath = (code: string) => `${achievementPath(code)}/pdf`;

/** "estudeai-trilha-backend-ABCDE-FGHJK.pdf" (ASCII, seguro em cabeçalho). */
export function completionPdfFilename(a: Pick<PublicAchievementDto, "targetArea" | "code">): string {
  return `estudeai-trilha-${a.targetArea}-${a.code}.pdf`;
}
