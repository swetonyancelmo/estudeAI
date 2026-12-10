import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Área logada e interna fora da busca; páginas públicas liberadas. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/roadmaps", "/wizard", "/revisao", "/admin", "/conta", "/portfolio", "/email"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
