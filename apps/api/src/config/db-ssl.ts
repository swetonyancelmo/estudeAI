/**
 * V8 — com TLS ligado, o certificado do Postgres é VALIDADO: sem isso,
 * qualquer um no caminho entre a API e o banco (MITM) leria a senha e os
 * dados. O Neon usa certificado de CA pública, que o Node já reconhece.
 *
 * `DB_SSL_REJECT_UNAUTHORIZED=false` desliga a validação, só para um banco
 * com certificado próprio (autoassinado). Não use com o Neon.
 */
export function rejectUnauthorized(): boolean {
  return process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false';
}
