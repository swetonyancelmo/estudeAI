import { findTrack, type RoadmapStatus, type TargetArea } from "@estudeai/shared-types";

/**
 * Nome das ÁREAS (filtros, modelos de README). O nome de uma trilha vem do
 * catálogo: `trackLabel` nos DTOs de roadmap, ou `publicTrackLabel`.
 */
export const AREA_LABELS: Record<TargetArea, string> = {
  frontend: "Frontend",
  backend: "Backend",
  fullstack: "Fullstack",
  devops: "DevOps",
};

/** Nome curto de uma trilha do catálogo, ex.: "Backend com Java". */
export function publicTrackLabel(slug: string): string {
  return findTrack(slug)?.label ?? slug;
}

export const STATUS_LABELS: Record<RoadmapStatus, string> = {
  draft: "Rascunho",
  active: "Ativo",
  archived: "Arquivado",
};

/** Data curta em pt-BR ("14 ago 2026") a partir do ISO devolvido pela API. */
export function formatCreatedAt(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
