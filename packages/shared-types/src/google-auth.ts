/**
 * Login com Google: o callback é uma navegação do browser, então a falha volta
 * para o site como `/login?erro=<código>`.
 */
export const GOOGLE_AUTH_ERRORS = [
  /** A pessoa fechou ou recusou a tela do Google. */
  "google-cancelado",
  /** O Google não confirma que o e-mail é da pessoa. */
  "google-email",
  /** O e-mail já está ligado a outra conta Google. */
  "google-conta",
  /** Qualquer outra falha (state inválido, troca do código, rede). */
  "google-falhou",
] as const;

export type GoogleAuthErrorCode = (typeof GOOGLE_AUTH_ERRORS)[number];
