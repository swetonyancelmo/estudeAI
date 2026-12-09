import { ImageResponse } from "next/og";
import { OG_SIZE, ProgressCard } from "@/components/og/progress-card";
import { achievementDate, achievementTitle } from "@/lib/achievements/format";
import { TRACK_COLORS, fetchPublicAchievement } from "@/lib/public/api";

export const alt = "Conquista no estudeAI: trilha, estação e percentual concluído";
export const size = OG_SIZE;
export const contentType = "image/png";

/** C3 — reaproveita a arte do roadmap público (C1). */
export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const achievement = await fetchPublicAchievement(code);
  if (!achievement) {
    return new ImageResponse(
      <ProgressCard eyebrow="estudeAI" title="Monte seu roadmap de programação" percent={null} caption="Frontend · Backend · Fullstack · DevOps" color="#f0562e" />,
      size,
    );
  }
  const who = achievement.holderName ? `${achievement.holderName} · ` : "";
  return new ImageResponse(
    <ProgressCard
      eyebrow={`${who}Registro de progresso · ${achievementDate(achievement.completedAt)}`}
      title={achievementTitle(achievement)}
      percent={achievement.percent}
      caption={`${achievement.trackTitle} · código ${achievement.code}`}
      color={TRACK_COLORS[achievement.targetArea]}
    />,
    size,
  );
}
