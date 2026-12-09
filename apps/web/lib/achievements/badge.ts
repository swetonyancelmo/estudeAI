const LABEL = "estudeAI";

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Largura aproximada de Verdana 11px, como nos badges do shields.io. */
const textWidth = (text: string) => Math.round(text.length * 6.8) + 12;

/** Badge SVG simples para o README (C3). Mesmo dado da página pública. */
export function badgeSvg(message: string, color: string): string {
  const left = textWidth(LABEL);
  const right = textWidth(message);
  const width = left + right;
  const label = escapeXml(LABEL);
  const msg = escapeXml(message);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${label}: ${msg}">
<title>${label}: ${msg}</title>
<clipPath id="r"><rect width="${width}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#r)"><rect width="${left}" height="20" fill="#1d1a17"/><rect x="${left}" width="${right}" height="20" fill="${color}"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
<text x="${left / 2}" y="14">${label}</text><text x="${left + right / 2}" y="14">${msg}</text>
</g></svg>`;
}

