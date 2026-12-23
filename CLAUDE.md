# CLAUDE.md - estudeAI

> Fonte de contexto para qualquer agente (Claude Code) trabalhando neste repositório.
> Requisitos em `REQUIREMENTS.md`, arquitetura em `ARCHITETURE.md`, como contribuir em `CONTRIBUTING.md`. Quando este arquivo e eles divergirem do código, o código vence: atualize o documento.

## 1. O que é o projeto

Plataforma que aplica um wizard de diagnóstico (objetivo, área, o que a pessoa já sabe, tempo semanal e estilo de aprendizado) e entrega um roadmap de estudos de uma das **trilhas curadas** (Frontend com React, Frontend com Angular, Backend com Node.js, Backend com Java, Backend com Python, Backend com C#, Fullstack, DevOps), organizado em módulos e tópicos. Quando uma área tem mais de uma trilha publicada, o wizard pergunta a tecnologia; "não sei" dá a trilha padrão, a primeira do catálogo (`TRACK_CATALOG` em `packages/shared-types/src/tracks.ts`). Usuário autenticado acompanha progresso, estuda com vídeos, docs, quizzes e desafios de código, e pode pedir reajuste do roadmap.

O conteúdo das trilhas **não é gerado a cada pedido**: vem de JSONs versionados em `apps/api/src/tracks/content/*.json`, sincronizados com o banco ao subir a API. O Gemini fica só na **justificativa** da trilha e no **reajuste** do roadmap, e na geração de candidatos de quiz e docs pelos scripts de curadoria (que sempre passam por revisão humana).

Status: **ambiente de testes**, em planos gratuitos (Neon, Render, Vercel), sem domínio próprio.

## 2. Estado atual e próximos passos

Todos os FRs de `REQUIREMENTS.md` estão implementados (FR-01 a FR-09). Em aberto:

- Ampliar as trilhas: o Frontend tem React e Angular, e o Backend tem Node.js, Java, Python e C#. As tecnologias planejadas estão todas publicadas; a próxima ainda não foi escolhida. Novos roadmaps além das 4 áreas.
- Uma trilha nova entra no catálogo com `published: false`, recebe o conteúdo completo (tópicos comuns vêm de `shared-topics.json` com `{ "use": slug }`) e só depois é publicada.
- Testes E2E do fluxo do wizard no front (hoje só há testes unitários na API).
- Domínio próprio e saída do ambiente de testes.

## 3. Decisões técnicas

| Decisão | Escolha | Motivo |
|---|---|---|
| Conteúdo | Trilhas curadas em JSON, no banco | Qualidade revisável, geração instantânea, sem depender de IA para o roadmap |
| ORM | TypeORM, com migrations (`migrationsRun`, sem `synchronize`) | Consistência com a stack já usada |
| Workspace | pnpm | Rápido e eficiente em disco para monorepo |
| Auth | JWT de acesso curto + refresh em cookie, Passport; Google opcional | Reduz escopo sem violar FR-03.1 |
| Cache de roadmaps (`roadmap_templates`) | **Legado**, não é mais usado na geração | Substituído pelas trilhas curadas |
| Recursos de estudo | Vídeos e docs no JSON da trilha; fila em segundo plano busca vídeos extras no YouTube | A cota do YouTube é pequena (~100 buscas/dia) |
| Tarefas agendadas | GitHub Actions chama rotas `/cron/*` com `CRON_SECRET` | O cron grátis da Vercel roda só 1x por dia |
| E-mail | Nodemailer (SMTP) ou Resend (HTTP) | O plano grátis do Render bloqueia SMTP; lá use Resend |
| Deploy | Neon (banco) + Render (API) + Vercel (web) | Planos gratuitos |

## 4. Stack

- **apps/web:** Next.js 16 (App Router), Tailwind + Shadcn UI, TanStack Query (estado do servidor) + Zustand (estado do wizard), Sandpack (desafios de código)
- **apps/api:** NestJS 11, TypeORM, PostgreSQL 16, JWT/Passport, `@google/genai`, Nodemailer/Resend
- **packages/shared-types:** DTOs, constantes e funções puras compartilhados (contrato entre web e api). Sempre atualizar aqui antes de mudar payloads.

Em `apps/web`, leia o `AGENTS.md` antes de escrever código: esta versão do Next.js tem mudanças que podem diferir do que você conhece.

## 5. Regras de dados

- Cada roadmap do usuário é uma **cópia própria** da trilha. Mudar o JSON de uma trilha não altera roadmaps já criados.
- **Nunca apagar tópicos concluídos** ao reajustar: a IA recebe o progresso atual como contexto e reorganiza apenas o que resta.
- O progresso conta **etapas** = tópicos de estudo + projetos de módulo. Use as funções de `packages/shared-types` (`steps.ts`); não crie outra fórmula.
- Mudança de schema entra como migration em `apps/api/src/migrations`.

## 6. Integração com Gemini

- Saída estruturada (JSON Schema) e validação da resposta antes de usar: sem parsing manual no frontend (NFR-01).
- Toda chamada ao Gemini passa por serviços isolados em `apps/api` (`TrackJustificationService`, `RoadmapAdjustService`), nunca direto do controller.
- Lista de modelos em `GEMINI_MODELS`, com retry, backoff e tempo total limitado. Falha vira 502, 503 ou 504.
- A justificativa tem texto de reserva por regra: a geração do roadmap **nunca** falha por erro de IA.

## 7. Convenções de execução

- Branch por mudança e PR para a `main`. Commits no formato `tipo(escopo): resumo`, em português, referenciando o FR quando houver (ex: `feat(FR-05): quiz por tópico`).
- Testes: unitários no NestJS (`pnpm --filter api test`), lint no front (`pnpm --filter web lint`) e `pnpm build` antes do PR.
- Nunca commitar chave de API, senha ou `.env`. Variáveis novas entram documentadas em `apps/api/.env.example` ou `apps/web/.env.example`.
- Todo endpoint novo em `apps/api` precisa do DTO correspondente em `packages/shared-types` no mesmo PR.
- Conteúdo de trilha gerado com IA (quiz, docs, vídeos) passa por validação de links e **revisão do diff** antes de commitar. Scripts em `apps/api/scripts` (`docs:curate`, `quiz:curate`, `videos`, `links:check`, `content:scan`).
- Anotações de trabalho (especificações internas, auditorias, pesquisas) não vão para o repositório. Se criar uma pasta `docs/` local, mantenha-a fora do commit.
