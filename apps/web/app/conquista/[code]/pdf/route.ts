import { renderToBuffer } from "@react-pdf/renderer";
import { CompletionDocument } from "@/lib/pdf/completion-document";
import { achievementUrl, completionPdfFilename } from "@/lib/achievements/format";
import { TRACK_COLORS, fetchPublicAchievement } from "@/lib/public/api";
import { AREA_LABELS } from "@/lib/roadmaps/labels";

/**
 * PDF de conclusão de trilha. Só existe para conquista de ROTA inteira;
 * estação e código inexistente dão 404. Mesmos dados da página pública
 * (nome só se a pessoa preencheu em Sua conta).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const achievement = await fetchPublicAchievement(code);
  if (!achievement || achievement.kind !== "roadmap") {
    return new Response("PDF não encontrado.", { status: 404 });
  }

  // Chamado como função: devolve o <Document> que o renderToBuffer espera.
  const pdf = await renderToBuffer(
    CompletionDocument({
      holderName: achievement.holderName,
      trackTitle: achievement.trackTitle,
      areaLabel: AREA_LABELS[achievement.targetArea],
      stationsTotal: achievement.stationsTotal,
      minutesStudied: achievement.minutesStudied,
      completedAt: achievement.completedAt,
      code: achievement.code,
      verifyUrl: achievementUrl(achievement.code),
      color: TRACK_COLORS[achievement.targetArea],
    }),
  );

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${completionPdfFilename(achievement)}"`,
      // O nome pode ser retirado a qualquer momento: nada de cache.
      "Cache-Control": "no-store",
    },
  });
}
