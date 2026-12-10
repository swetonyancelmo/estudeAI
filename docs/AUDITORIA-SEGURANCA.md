# Auditoria de segurança — estudeAI (10/12/2026)

Escopo: `apps/api` (NestJS), `apps/web` (Next.js), dependências de produção.
Método: leitura do código pensando como atacante (auth, IDOR, injeção, XSS, CSRF, SSRF, rate limit, IA, segredos, headers, dependências).

Ordem de correção sugerida = ordem da lista. Cada item tem: onde, como explorar, como corrigir, como provar que corrigiu.

---

## V1 — CRÍTICA: virar admin cadastrando o e-mail do admin

**Onde:** [auth.service.ts:53](apps/api/src/auth/auth.service.ts#L53), [register.dto.ts](apps/api/src/auth/dto/register.dto.ts), [admin.guard.ts:33-34](apps/api/src/admin/admin.guard.ts#L33-L34), migration `1786...` (`UQ_users_email` diferencia maiúsculas).

**Problema:** três falhas juntas.
1. O cadastro por senha não verifica o e-mail: qualquer pessoa cria conta com qualquer endereço.
2. O e-mail é gravado como foi digitado e o índice único diferencia maiúsculas, então `ADMIN@dominio.com` passa mesmo se `admin@dominio.com` já existir.
3. O `AdminGuard` compara em minúsculas com `ADMIN_EMAILS`.

**Exploração:**
```
POST /api/v1/auth/register {"email":"ADMIN@dominio.com","password":"qualquer123"}
GET  /api/v1/admin/metrics   (Bearer do token recebido) → 200
```
Se o e-mail do admin ainda não tiver conta, nem precisa trocar a caixa.

**Correção:**
- Normalizar e-mail (`trim().toLowerCase()`) com `@Transform` no `RegisterDto` e antes do `findByEmail` no login (`LocalStrategy`/`validateUser`).
- Migration: índice único em `LOWER(email)`. Antes, tratar duplicatas de caixa que já existam: listar com uma query e decidir manualmente, sem apagar automaticamente.
- Admin não pode depender só de um e-mail que não foi verificado. Mínimo: o `AdminGuard` exige `googleId` não nulo (e-mail verificado pelo Google), ou uma coluna `is_admin` no banco definida à mão. Ideal: verificação de e-mail no cadastro (ver V2).

**Prova:** teste e2e: cadastrar `ADMIN@x` com `ADMIN_EMAILS=admin@x` → `/admin/*` responde 403; cadastrar `Foo@x` depois de `foo@x` → 409.

---

## V2 — ALTA: cadastro sem verificação de e-mail (ocupar o e-mail de outra pessoa)

**Onde:** [auth.service.ts:53-65](apps/api/src/auth/auth.service.ts#L53-L65).

**Problema:** um atacante cadastra `vitima@gmail.com` antes da vítima. A vítima recebe 409 ao tentar se cadastrar por senha. Lembretes por e-mail (C2) passam a sair para a vítima a pedido do atacante (spam pelo domínio do estudeAI, o que prejudica a reputação de envio). O vínculo com o Google já se protege disso (apaga a senha e derruba as sessões em `linkGoogle`), mas o cadastro por senha não tem defesa.

**Correção:** token de verificação por e-mail (Resend já está integrado). Antes de verificar: não enviar lembretes, não contar como admin, e permitir que um novo cadastro do mesmo e-mail substitua a conta não verificada depois de X horas.

---

## V3 — ALTA: dependências com CVEs críticas e altas

`pnpm audit --prod` retorna 126 vulnerabilidades (7 críticas e 45 altas). As que importam:

| Pacote | Caminho | Corrigido em | Risco real aqui |
|---|---|---|---|
| `next` | apps/web | ≥ 16.3.8 | 5 críticas (RCE em host Windows) e SSRF no Image Optimization. Atualizar já. |
| `axios`, `follow-redirects` | apps/web (direto) | ≥ 1.20.0 / ≥ 1.16.1 | ReDoS, vazamento de credencial em redirect |
| `proxy-addr`, `body-parser`, `fast-uri`, `ws`, `zod`, `cross-spawn`, `@modelcontextprotocol/sdk` | via `@google/genai` | ver audit | atualizar `@google/genai` |
| `multer` | via `@nestjs/platform-express` | ≥ 2.3.0 | DoS com multipart; atualizar Nest |
| `brace-expansion` | via `typeorm` | ≥ 2.1.6 | DoS |
| `shadcn` (e `undici`, `systeminformation`, `js-yaml` por baixo) | apps/web **em dependencies** | — | `shadcn` é CLI: mover para `devDependencies` |

**Correção:** `pnpm up` dos diretos, `pnpm.overrides` para os transitivos que não sobem sozinhos, mover `shadcn` (e `axios`, se não for usado em runtime) para dev. Rodar os testes e o build depois.
**Prova:** `pnpm audit --prod --audit-level=high` sem achados. Incluir esse comando no CI.

---

## V4 — MÉDIA: detecção de reuso do refresh token não existe, e a rotação tem race

**Onde:** [auth.service.ts:90-113](apps/api/src/auth/auth.service.ts#L90-L113).

**Problema:**
- O comentário diz "reuso → revogamos todas as sessões", mas o código só responde 401. Um refresh token roubado e usado antes da vítima vira uma sessão permanente para o atacante. A vítima só é deslogada e não fica sabendo de nada.
- `findOne` e depois `delete` não é atômico: duas requisições simultâneas com o mesmo token geram duas sessões válidas.

**Correção:**
- `DELETE FROM refresh_tokens WHERE token_hash=$1 RETURNING *`: só quem apagou a linha emite a sessão nova.
- Coluna `family_id` (uma por login). Guardar os hashes rotacionados (ou marcar `revoked_at` em vez de apagar). Token já rotacionado apresentado de novo → revogar a família inteira (ou incrementar `users.session_version`).

**Prova:** teste unitário: dois `refresh` concorrentes com o mesmo token → só um passa. Reapresentar um token antigo → todas as sessões da família caem.

---

## V5 — MÉDIA: access token continua valendo depois de "derrubar sessões"

**Onde:** [jwt.strategy.ts:30-37](apps/api/src/auth/strategies/jwt.strategy.ts#L30-L37), [users.service.ts:60-75](apps/api/src/users/users.service.ts#L60-L75).

**Problema:** `linkGoogle` sobe o `session_version` para "toda sessão aberta cair", mas o JWT não carrega a versão. Quem cadastrou a conta antes (cenário de V2) continua com acesso por até `JWT_ACCESS_TTL` (15 min). O mesmo acontece no logout.

**Correção:** incluir `sv: user.sessionVersion` no payload e comparar no `JwtStrategy.validate` (o usuário já é lido do banco ali, então não custa nada a mais).

---

## V6 — MÉDIA: rate limit por IP frágil (bypass ou bloqueio de todo mundo)

**Onde:** [main.ts:13-15](apps/api/src/main.ts#L13-L15), [app.module.ts:28-34](apps/api/src/app.module.ts#L28-L34), [auth.controller.ts:53](apps/api/src/auth/auth.controller.ts#L53).

**Problema:**
- Sem `TRUST_PROXY=true` no Render, todo usuário aparece com o IP do proxy. Assim, 10 logins errados de qualquer pessoa bloqueiam o login de todos por 15 min (DoS trivial).
- Com `TRUST_PROXY=true`, o limite é só por IP: força bruta distribuída (vários IPs) contra uma conta não tem limite.
- Esse limite fica em memória: com mais de uma instância, ele se multiplica.

**Correção:** confirmar `TRUST_PROXY=true` em produção. Limitar o login também por e-mail (tracker = IP + e-mail normalizado), com backoff progressivo por conta. Se houver mais de uma instância, usar storage compartilhado (Redis/Postgres) no throttler.

---

## V7 — MÉDIA: web sem headers de segurança (CSP, anti-clickjacking, HSTS)

**Onde:** [next.config.ts](apps/web/next.config.ts) (sem `headers()`).

**Problema:** nenhuma CSP, `X-Frame-Options`/`frame-ancestors`, HSTS, `Referrer-Policy` ou `Permissions-Policy`. O site pode ser embutido em iframe por terceiros (clickjacking em "Excluir roadmap", "Compartilhar"). Além disso, o leitor de docs usa `dangerouslySetInnerHTML` ([doc-reader.tsx:316](apps/web/components/study/doc-reader.tsx#L316)) e hoje depende só do sanitizador, sem CSP como segunda camada.

**Correção:** `async headers()` no `next.config.ts` com `Content-Security-Policy` (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `connect-src` para a API, `img-src` com `i.ytimg.com`, `developer.mozilla.org`, `mdn.github.io`, `frame-src` para YouTube e Sandpack), `Strict-Transport-Security`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff`. Começar em `Content-Security-Policy-Report-Only` para não quebrar o Sandpack.

---

## V8 — MÉDIA: conexão com o Postgres sem validar certificado

**Onde:** [typeorm.config.ts:24-25](apps/api/src/config/typeorm.config.ts#L24-L25) (`rejectUnauthorized: false`).

**Problema:** com o TLS ligado mas sem validar o certificado, a conexão aceita um man-in-the-middle entre o Render e o Neon. Quem estiver no meio lê credenciais e dados.
**Correção:** `rejectUnauthorized: true` (o Neon usa uma CA pública) ou `sslmode=verify-full` na `DATABASE_URL`.

---

## V9 — BAIXA: logout/refresh aceitam POST de qualquer origem (CSRF)

**Onde:** [refresh-cookie.ts:13-14](apps/api/src/auth/refresh-cookie.ts#L13-L14) (`SameSite=None` em prod), [auth.controller.ts:72-97](apps/api/src/auth/auth.controller.ts#L72-L97).

**Problema:** qualquer site pode disparar um `<form method=POST>` para `/auth/logout` e deslogar a vítima, ou para `/auth/refresh` e rotacionar o token. Não dá para roubar o token (o CORS bloqueia a leitura), mas dá para incomodar a vítima e, em conjunto com V4, atrapalhar a detecção de reuso.
**Correção:** nas rotas POST de `/auth/*`, recusar quando o header `Origin` existe e é diferente de `WEB_ORIGIN`. Exigir `Content-Type: application/json`, que não sai de um form simples.

---

## V10 — BAIXA: enumeração de contas

**Onde:** [auth.service.ts:56](apps/api/src/auth/auth.service.ts#L56) ("E-mail já cadastrado."), erro `google-conta`.
**Problema:** confirma se um e-mail tem conta. Com o limite de 10/15 min por IP é lento, mas é viável com vários IPs.
**Correção:** resolver junto com V2. O cadastro responde sempre "enviamos um e-mail de confirmação", e o e-mail diz "você já tem conta" quando for o caso.

---

## V11 — BAIXA: leitor da MDN sem limite real de tamanho

**Onde:** [mdn-reader.service.ts:110-115](apps/api/src/docs/mdn-reader.service.ts#L110-L115).
**Problema:** o limite só olha `content-length`. Uma resposta chunked sem esse header vai inteira para `response.json()`. O risco é baixo (o host é fixo, `developer.mozilla.org`), mas a proteção não faz o que promete.
**Correção:** ler o corpo em stream e abortar ao passar de `MAX_RESPONSE_BYTES`.

---

## V12 — BAIXA: sanitizador da MDN permite `id` em qualquer elemento (DOM clobbering)

**Onde:** [mdn-sanitize.ts:144](apps/api/src/docs/mdn-sanitize.ts#L144) (`'*': ['id']`).
**Problema:** um `id="..."` vindo do HTML externo pode sobrescrever globais (`window.foo`) e colidir com ids da própria página.
**Correção:** prefixar os ids (`mdn-${id}`) e ajustar os links `#ancora` no mesmo `transformTags`.

---

## V13 — BAIXA: política de senha fraca

**Onde:** [register.dto.ts](apps/api/src/auth/dto/register.dto.ts) (só mínimo de 8).
**Correção:** recusar senhas vazadas (k-anonymity do HIBP ou uma lista local das 10 mil mais comuns) e senha igual ao e-mail.

---

## V14 — INFO: injeção de prompt no reajuste vira conteúdo público

**Onde:** `POST /roadmap/:id/adjust` → títulos e descrições gerados pela IA → `/r/[slug]` público.
**Problema:** o validador protege o progresso, mas o texto vem da IA guiada pelo usuário. Com injeção de prompt, alguém publica uma página no domínio do estudeAI com texto arbitrário (golpe, spam, ofensa). O React escapa o HTML, então não é XSS. É abuso de conteúdo.
**Correção:** limites de tamanho e de padrões (URLs, telefones) nos títulos e descrições gerados, e um botão "denunciar" na página pública.

---

## Conferido e sem achado

- IDOR/BOLA: todas as rotas de roadmap, tópico, recurso, quiz, desafio, nota, estatísticas, compartilhamento e revisão checam o dono no serviço (`loadOwned`/`loadOwnedTopic`, `card.userId`).
- Mass assignment: `ValidationPipe` com `whitelist` + `forbidNonWhitelisted`; DTOs fechados.
- SQL injection: as queries cruas usam parâmetros `$n`; nenhuma interpolação com `${}` em SQL.
- OAuth Google: `state` em cookie com comparação em tempo constante; só aceita `email_verified === true`; o vínculo derruba senha e sessões.
- Cron: segredo comparado com `timingSafeEqual`; fechado quando o segredo não está configurado.
- Descadastro: token de 192 bits; a resposta é a mesma para token inexistente.
- Slug público (~95 bits) e badge SVG com escape; JSON-LD escapa `<`.
- SSRF: o leitor da MDN monta a URL a partir de um slug validado e confere o host final; os links de recursos só vêm de fonte estruturada (YouTube API e grounding).
- Segredos: nenhum `.env` versionado no histórico do git.
