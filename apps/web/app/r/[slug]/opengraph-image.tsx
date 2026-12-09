import { ImageResponse } from "next/og";
import { countSteps, stepsLabel } from "@estudeai/shared-types";
import { OG_SIZE, ProgressCard } from "@/components/og/progress-card";
import { TRACK_COLORS, fetchPublicRoadmap } from "@/lib/public/api";
import { AREA_LABELS } from "@/lib/roadmaps/labels";

export const alt = "Roadmap de estudos no estudeAI, com a trilha e o percentual concluído";
export const size = OG_SIZE;
export const contentType = "image/png";

/** C1 — imagem de compartilhamento: nome da trilha e % concluído. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const roadmap = await fetchPublicRoadmap(slug);
  if (!roadmap) {
    return new ImageResponse(
      <ProgressCard eyebrow="estudeAI" title="Monte seu roadmap de programação" percent={null} caption="Frontend · Backend · Fullstack · DevOps" color="#f0562e" />,
      size,
    );
  }
  const steps = countSteps(roadmap.modules.flatMap((m) => m.topics));
  return new ImageResponse(
    <ProgressCard
      eyebrow={`Roadmap · Trilha ${AREA_LABELS[roadmap.targetArea]}`}
      title={roadmap.trackTitle}
      percent={roadmap.progress?.percent ?? null}
      caption={`${roadmap.modules.length} estações · ${stepsLabel(steps.total)} · ~${roadmap.totalHours}h`}
      color={TRACK_COLORS[roadmap.targetArea]}
    />,
    size,
  );
}
