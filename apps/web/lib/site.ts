/**
 * URL pública do site, para links compartilháveis, canonical, sitemap e Open
 * Graph. Em produção: NEXT_PUBLIC_SITE_URL (ex.: https://estude-ai-ten.vercel.app).
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/$/, "");

export const trackPath = (slug: string) => `/trilhas/${slug}`;
export const projectPath = (slug: string) => `/projetos/${slug}`;
export const publicRoadmapPath = (slug: string) => `/r/${slug}`;
export const publicRoadmapUrl = (slug: string) => `${SITE_URL}${publicRoadmapPath(slug)}`;

/** Links de compartilhamento padrão (sem integração de API). */
export function shareLinks(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    x: `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  };
}
