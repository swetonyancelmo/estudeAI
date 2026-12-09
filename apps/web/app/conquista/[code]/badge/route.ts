import { badgeMessage } from "@/lib/achievements/format";
import { TRACK_COLORS, fetchPublicAchievement } from "@/lib/public/api";
import { badgeSvg } from "@/lib/achievements/badge";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const achievement = await fetchPublicAchievement(code);
  const svg = achievement
    ? badgeSvg(badgeMessage(achievement), TRACK_COLORS[achievement.targetArea])
    : badgeSvg("não encontrado", "#6b625a");
  return new Response(svg, {
    status: achievement ? 200 : 404,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      // O GitHub guarda a imagem no proxy dele; 1 h é o bastante.
      "Cache-Control": "public, max-age=3600",
    },
  });
}
