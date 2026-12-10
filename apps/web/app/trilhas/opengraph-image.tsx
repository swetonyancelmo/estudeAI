import { ImageResponse } from "next/og";
import { OG_SIZE, ProgressCard } from "@/components/og/progress-card";

export const alt = "Trilhas de estudo de programação do estudeAI";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <ProgressCard
      eyebrow="Trilhas de estudo"
      title="O que estudar, módulo por módulo"
      percent={null}
      caption="Frontend · Backend · Fullstack · DevOps"
      color="#f0562e"
    />,
    size,
  );
}
