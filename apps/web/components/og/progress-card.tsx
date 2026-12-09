/**
 * Arte das imagens de compartilhamento (Open Graph / Twitter / WhatsApp /
 * LinkedIn), desenhada para o `ImageResponse` do next/og: só flexbox e
 * estilos inline. Usada pelo roadmap público e pelas conquistas (C3).
 */
export const OG_SIZE = { width: 1200, height: 630 };

export function ProgressCard({
  eyebrow,
  title,
  percent,
  caption,
  color,
}: {
  eyebrow: string;
  title: string;
  /** Nulo quando o dono não mostra o progresso. */
  percent: number | null;
  caption: string;
  color: string;
}) {
  const stops = 6;
  const reached = percent === null ? 0 : (percent / 100) * (stops - 1);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#faf6f0",
        color: "#1d1a17",
        padding: "64px 72px",
        borderTop: `20px solid ${color}`,
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div style={{ display: "flex", fontSize: 30, color: "#6b625a", letterSpacing: 1 }}>{eyebrow}</div>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 800, lineHeight: 1.05, maxWidth: 1000 }}>
          {title}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        {percent !== null && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 16 }}>
            <div style={{ display: "flex", fontSize: 120, fontWeight: 800, lineHeight: 1 }}>{percent}%</div>
            <div style={{ display: "flex", fontSize: 36, color: "#6b625a", paddingBottom: 16 }}>concluído</div>
          </div>
        )}
        {/* A linha de metrô com as estações, como na interface. */}
        <div style={{ display: "flex", alignItems: "center", position: "relative", height: 36 }}>
          <div style={{ position: "absolute", left: 18, right: 18, top: 15, height: 6, background: "#e4ddd3", display: "flex" }} />
          <div
            style={{
              position: "absolute",
              left: 18,
              top: 15,
              height: 6,
              width: `${(reached / (stops - 1)) * 100 * 0.97}%`,
              background: color,
              display: "flex",
            }}
          />
          <div style={{ display: "flex", width: "100%", justifyContent: "space-between" }}>
            {Array.from({ length: stops }, (_, i) => (
              <div
                key={i}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  border: `6px solid ${i <= reached ? color : "#d6cdc1"}`,
                  background: i <= reached ? color : "#faf6f0",
                  display: "flex",
                }}
              />
            ))}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30 }}>
          <div style={{ display: "flex", color: "#6b625a" }}>{caption}</div>
          <div style={{ display: "flex", fontWeight: 800 }}>
            estude<span style={{ color: "#f0562e" }}>AI</span>
          </div>
        </div>
      </div>
    </div>
  );
}
