import type { MetadataRoute } from "next";
import { TRACK_CATALOG } from "@estudeai/shared-types";
import { fetchPublicProjects, fetchPublicSitemap } from "@/lib/public/api";
import { SITE_URL, projectPath, publicRoadmapPath, trackPath } from "@/lib/site";

/** Páginas públicas e SÓ os roadmaps publicados (a API não lista os privados). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [roadmaps, projects] = await Promise.all([
    fetchPublicSitemap(),
    // Sem a API, o sitemap sai sem os projetos em vez de quebrar.
    fetchPublicProjects().catch(() => []),
  ]);
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/trilhas`, changeFrequency: "monthly", priority: 0.9 },
    ...TRACK_CATALOG.filter((track) => track.published).map((track) => ({
      url: `${SITE_URL}${trackPath(track.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/projetos`, changeFrequency: "monthly", priority: 0.8 },
    ...projects.map((project) => ({
      url: `${SITE_URL}${projectPath(project.slug)}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/register`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacidade`, changeFrequency: "yearly", priority: 0.2 },
    ...roadmaps.map((entry) => ({
      url: `${SITE_URL}${publicRoadmapPath(entry.slug)}`,
      lastModified: entry.lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
