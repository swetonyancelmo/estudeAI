import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  // V7 — CSP, anti-clickjacking, HSTS e afins em toda resposta do web.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders(process.env.NODE_ENV !== "production"),
      },
    ];
  },
  // O PDF de conclusão lê as fontes do disco: elas precisam ir junto da função.
  outputFileTracingIncludes: {
    "/conquista/[code]/pdf": ["./lib/pdf/fonts/**"],
  },
  images: {
    // Thumbnails dos vídeos/playlists do YouTube (Etapa 8). É o ÚNICO host
    // remoto liberado, e vem sempre do campo `thumbnails` da YouTube Data API —
    // nunca de uma URL escolhida por usuário ou pela IA.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "i.ytimg.com",
        pathname: "/vi/**",
      },
    ],
  },
};

export default nextConfig;
