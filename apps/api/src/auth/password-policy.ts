import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@estudeai/shared-types';
import { COMMON_PASSWORDS } from './common-passwords';

/**
 * V13 — além do tamanho, recusa as senhas que um ataque de dicionário tenta
 * primeiro e a que repete o próprio e-mail. Devolve o motivo, ou nulo.
 */
export function passwordProblem(
  password: string,
  email: string,
): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `A senha deve ter ao menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_LENGTH) {
    return `A senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`;
  }
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower) || /^(.)\1+$/.test(password)) {
    return 'Essa senha é das mais usadas e fácil de adivinhar. Escolha outra.';
  }
  const localPart = email.split('@')[0]?.toLowerCase() ?? '';
  if (localPart.length >= 4 && lower.includes(localPart)) {
    return 'A senha não pode conter o seu e-mail.';
  }
  return null;
}
