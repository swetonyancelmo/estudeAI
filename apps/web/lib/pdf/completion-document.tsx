import path from "node:path";
import {
  Circle,
  Document,
  Font,
  G,
  Line,
  Link,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";

/**
 * PDF de conclusão de trilha. Mesmo sistema visual do app: papel #faf7f2,
 * tinta #1a1714, Bricolage Grotesque nos títulos, IBM Plex no texto, a linha
 * de metrô na cor da trilha. Não é certificado: o rodapé diz isso.
 *
 * As fontes ficam no repositório (lib/pdf/fonts, licença OFL) para gerar o
 * PDF sem depender do Google Fonts.
 */
const FONTS = path.join(process.cwd(), "lib/pdf/fonts");
Font.register({ family: "Bricolage", src: path.join(FONTS, "bricolage-grotesque-latin-800-normal.woff"), fontWeight: 800 });
Font.register({
  family: "Plex",
  fonts: [
    { src: path.join(FONTS, "ibm-plex-sans-latin-400-normal.woff"), fontWeight: 400 },
    { src: path.join(FONTS, "ibm-plex-sans-latin-600-normal.woff"), fontWeight: 600 },
  ],
});
Font.register({ family: "PlexMono", src: path.join(FONTS, "ibm-plex-mono-latin-500-normal.woff"), fontWeight: 500 });
// Sem hifenização automática: nome de trilha e de pessoa não se quebram.
Font.registerHyphenationCallback((word) => [word]);

const INK = "#1a1714";
const PAPER = "#faf7f2";
const MUTED = "#5c5650";
const FAINT = "#6b655e";
const BORDER = "#e8e2d9";
const BRAND = "#f0562e";

export interface CompletionPdfData {
  holderName: string | null;
  trackTitle: string;
  areaLabel: string;
  stationsTotal: number;
  minutesStudied: number;
  completedAt: string;
  code: string;
  verifyUrl: string;
  color: string;
}

const s = StyleSheet.create({
  page: { backgroundColor: PAPER, color: INK, fontFamily: "Plex", fontSize: 11, padding: 0 },
  band: { height: 14 },
  body: { flex: 1, paddingHorizontal: 56, paddingTop: 36, paddingBottom: 32, justifyContent: "space-between" },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  wordmark: { fontFamily: "Bricolage", fontWeight: 800, fontSize: 18, letterSpacing: -0.3 },
  eyebrow: { fontFamily: "PlexMono", fontWeight: 500, fontSize: 9, letterSpacing: 1.6, color: FAINT, marginTop: 34 },
  title: { fontFamily: "Bricolage", fontWeight: 800, fontSize: 40, lineHeight: 1.05, letterSpacing: -0.8, marginTop: 10, maxWidth: 640 },
  lead: { fontSize: 13, lineHeight: 1.5, color: MUTED, marginTop: 14, maxWidth: 600 },
  name: { fontWeight: 600, color: INK },
  facts: { flexDirection: "row", borderTopWidth: 1, borderTopColor: BORDER, paddingTop: 14, marginTop: 4 },
  fact: { flex: 1, paddingRight: 12 },
  factLabel: { fontFamily: "PlexMono", fontWeight: 500, fontSize: 8, letterSpacing: 1.2, color: FAINT },
  factValue: { fontWeight: 600, fontSize: 12, marginTop: 5 },
  mono: { fontFamily: "PlexMono", fontWeight: 500 },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 16 },
  disclaimer: { fontSize: 8.5, lineHeight: 1.45, color: FAINT, maxWidth: 470 },
  verify: { fontSize: 8.5, color: FAINT, textAlign: "right" },
  link: { color: "#bf3a12", textDecoration: "none" },
});

/** Símbolo do estudeAI (o mesmo de components/brand/logo-mark.tsx). */
function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <Svg viewBox="14 14 126 92" width={(size * 126) / 92} height={size}>
      <Path d="M26 60 H94 A34 34 0 1 0 86.05 81.85" stroke={BRAND} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={26} cy={60} r={6} fill={PAPER} stroke={INK} strokeWidth={4} />
      <Circle cx={60} cy={26} r={6} fill={PAPER} stroke={INK} strokeWidth={4} />
      <Circle cx={86.05} cy={81.85} r={9} fill={INK} />
      <Circle cx={86.05} cy={81.85} r={4.2} fill={BRAND} />
      <G stroke={INK} strokeWidth={4.5} strokeLinecap="round">
        <Line x1={100.4} y1={83.87} x2={106.35} y2={84.71} />
        <Line x1={97.15} y1={91.18} x2={101.75} y2={95.03} />
        <Line x1={90.53} y1={95.65} x2={92.38} y2={101.35} />
      </G>
    </Svg>
  );
}

/** A linha da trilha percorrida: todas as estações cheias, o fim marcado. */
function RouteLine({ stations, color }: { stations: number; color: string }) {
  const width = 730;
  const stops = Math.max(2, stations + 1); // estações + o fim da linha
  const step = (width - 24) / (stops - 1);
  return (
    <Svg width={width} height={30} viewBox={`0 0 ${width} 30`}>
      <Line x1={12} y1={15} x2={width - 12} y2={15} stroke={color} strokeWidth={6} strokeLinecap="round" />
      {Array.from({ length: stops }, (_, i) =>
        i === stops - 1 ? (
          <G key={i}>
            <Circle cx={12 + i * step} cy={15} r={11} fill={INK} />
            <Circle cx={12 + i * step} cy={15} r={5} fill={color} />
          </G>
        ) : (
          <Circle key={i} cx={12 + i * step} cy={15} r={7} fill={color} stroke={PAPER} strokeWidth={3} />
        ),
      )}
    </Svg>
  );
}

function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "não registrado";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

export function CompletionDocument(data: CompletionPdfData) {
  const title = `Trilha ${data.areaLabel} concluída`;
  const verifyLabel = data.verifyUrl.replace(/^https?:\/\//, "");
  return (
    <Document
      title={`${title} · estudeAI`}
      author="estudeAI"
      subject={`Registro de conclusão da trilha ${data.trackTitle}`}
      creator="estudeAI"
      producer="estudeAI"
      language="pt-BR"
    >
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={[s.band, { backgroundColor: data.color }]} />
        <View style={s.body}>
          <View>
            <View style={s.brand}>
              <LogoMark />
              <Text style={s.wordmark}>
                estude<Text style={{ color: BRAND }}>AI</Text>
              </Text>
            </View>

            <Text style={s.eyebrow}>REGISTRO DE CONCLUSÃO</Text>
            <Text style={s.title}>{title}</Text>
            <Text style={s.lead}>
              {data.holderName ? (
                <>
                  <Text style={s.name}>{data.holderName}</Text> concluiu todas as etapas da trilha{" "}
                </>
              ) : (
                "Todas as etapas da trilha "
              )}
              <Text style={s.name}>{data.trackTitle}</Text>
              {data.holderName ? " no estudeAI, " : " foram concluídas no estudeAI, "}
              do primeiro tópico ao último checkpoint.
            </Text>
          </View>

          <View>
            <RouteLine stations={data.stationsTotal} color={data.color} />
            <View style={[s.facts, { marginTop: 18 }]}>
              <View style={s.fact}>
                <Text style={s.factLabel}>CONCLUÍDA EM</Text>
                <Text style={s.factValue}>{formatDate(data.completedAt)}</Text>
              </View>
              <View style={s.fact}>
                <Text style={s.factLabel}>ESTAÇÕES</Text>
                <Text style={s.factValue}>{data.stationsTotal} de {data.stationsTotal}</Text>
              </View>
              <View style={s.fact}>
                <Text style={s.factLabel}>TEMPO DE ESTUDO REGISTRADO</Text>
                <Text style={s.factValue}>{formatMinutes(data.minutesStudied)}</Text>
              </View>
              <View style={s.fact}>
                <Text style={s.factLabel}>CÓDIGO</Text>
                <Text style={[s.factValue, s.mono]}>{data.code}</Text>
              </View>
            </View>

            <View style={s.footer}>
              <Text style={s.disclaimer}>
                Documento gerado pela plataforma estudeAI a partir das etapas marcadas como
                concluídas e do tempo de estudo registrado. É um registro de progresso pessoal,
                não um certificado de curso nem de instituição de ensino.
              </Text>
              <Text style={s.verify}>
                Confira este registro em{"\n"}
                <Link src={data.verifyUrl} style={s.link}>
                  {verifyLabel}
                </Link>
              </Text>
            </View>
          </View>
        </View>
      </Page>
    </Document>
  );
}
