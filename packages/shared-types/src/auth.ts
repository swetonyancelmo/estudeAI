// Contrato de autenticação compartilhado entre apps/web e apps/api.
// Interfaces puras (sem dependências de framework), no mesmo padrão de HealthStatusDto.
// O backend define classes DTO que `implements` estas interfaces — o tipo é definido uma única vez aqui.

export interface UserDto {
  id: string;
  email: string;
  /** ISO 8601 */
  createdAt: string;
  /** O dono do e-mail confirmou (link do cadastro ou Google). */
  emailVerified: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
}

/**
 * Resposta do cadastro: igual para e-mail novo e e-mail que já tem conta, para
 * não revelar quem é cliente. A conta só nasce quando o dono da caixa abre o
 * link e confirma a senha (`ConfirmSignupRequest`).
 */
export interface RegisterResponse {
  status: "pending";
}

/** Abertura do link do cadastro: o token do e-mail e a senha escolhida. */
export interface ConfirmSignupRequest {
  token: string;
  password: string;
}

/** Confirmação do e-mail de uma conta que já existia (pessoa logada). */
export interface ConfirmEmailRequest {
  token: string;
}

/** Senha: mesmas regras no web e na API. */
export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignora o que passa de 72 bytes. */
export const PASSWORD_MAX_LENGTH = 72;

/** E-mail como a API guarda e compara: sem espaços e em minúsculas. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Resposta de register/login/refresh.
 * O refresh token NÃO trafega aqui — ele vai num cookie httpOnly setado pela API.
 */
export interface AuthResponse {
  accessToken: string;
  user: UserDto;
}
