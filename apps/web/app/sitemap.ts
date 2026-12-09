import type { MetadataRoute } from "next";
import { fetchPublicSitemap } from "@/lib/public/api";
import { SITE_URL, publicRoadmapPath } from "@/lib/site";

/** Páginas públicas e SÓ os roadmaps publicados (a API não lista os privados). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const roadmaps = await fetchPublicSitemap();
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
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
