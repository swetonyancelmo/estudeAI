import { ImageResponse } from "next/og";
import { OG_SIZE, ProgressCard } from "@/components/og/progress-card";
import { TRACK_COLORS, fetchPublicTrack } from "@/lib/public/api";

export const alt = "Trilha de estudo no estudeAI, com módulos, horas e projetos";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const track = await fetchPublicTrack(slug);
  return new ImageResponse(
    <ProgressCard
      eyebrow="Trilha de estudo"
      title={track?.title ?? "Monte seu roadmap de programação"}
      percent={null}
      caption={
        track
          ? `${track.moduleCount} estações · ${track.topicCount} paradas · ~${track.totalHours}h`
          : "Frontend · Backend · Fullstack · DevOps"
      }
      color={track ? TRACK_COLORS[track.slug] : "#f0562e"}
    />,
    size,
  );
}
