/**
 * Headers de segurança do web (V7 em docs/AUDITORIA-SEGURANCA.md).
 *
 * Duas camadas:
 *  - APLICADA já: o que não tem como quebrar tela nenhuma. Proíbe o site de
 *    ser embutido em iframe de terceiros (clickjacking), plugins, troca de
 *    `<base>` e envio de formulário para outro domínio.
 *  - REPORT-ONLY: a política completa (de onde vêm scripts, conexões, imagens
 *    e frames). O navegador só avisa no console o que bloquearia. Quando o
 *    console estiver limpo nas telas com Sandpack e YouTube, troque
 *    `CSP_ENFORCE_FULL` para true e ela passa a valer.
 */

/** Mude para true depois de conferir o console (ver comentário acima). */
export const CSP_ENFORCE_FULL = false;

function apiOrigin(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1").origin;
  } catch {
    return "http://localhost:3001";
  }
}

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");
}

/** Diretivas que valem em qualquer caso. */
const BASE_DIRECTIVES: Record<string, string[]> = {
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
};

export function fullCspDirectives(isDev: boolean): Record<string, string[]> {
  return {
    "default-src": ["'self'"],
    // Next injeta scripts inline de hidratação; sem nonce, 'unsafe-inline' é
    // necessário. Ainda assim bloqueia <script src> de domínio desconhecido.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      // Player do YouTube (iframe_api e o widget que ele carrega).
      "https://www.youtube.com",
      "https://s.ytimg.com",
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://i.ytimg.com",
      "https://developer.mozilla.org",
      "https://mdn.github.io",
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      apiOrigin(),
      "https://*.codesandbox.io",
      ...(isDev ? ["ws:"] : []),
    ],
    "frame-src": [
      "https://www.youtube-nocookie.com",
      "https://www.youtube.com",
      // Bundler do Sandpack (desafios de código).
      "https://*.codesandbox.io",
    ],
    "worker-src": ["'self'", "blob:"],
    "media-src": ["'self'"],
    "manifest-src": ["'self'"],
    ...BASE_DIRECTIVES,
  };
}

export function securityHeaders(isDev: boolean): { key: string; value: string }[] {
  const full = serialize(fullCspDirectives(isDev));
  return [
    {
      key: "Content-Security-Policy",
      value: CSP_ENFORCE_FULL ? full : serialize(BASE_DIRECTIVES),
    },
    ...(CSP_ENFORCE_FULL ? [] : [{ key: "Content-Security-Policy-Report-Only", value: full }]),
    // Navegadores antigos que não entendem frame-ancestors.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    ...(isDev
      ? []
      : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}
