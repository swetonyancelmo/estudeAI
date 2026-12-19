# System Architecture Specification - estudeAI

> **Status (dez/2026):** descreve a arquitetura como ela está hoje. A versão inicial previa roadmap gerado pelo Gemini com cache; isso foi trocado por trilhas curadas (ver seção 3).

## 1. Estrutura do Monorepo
pnpm workspaces (`pnpm-workspace.yaml`).

```
/estudeAI
├── apps/
│   ├── web/            # Frontend (Next.js, App Router)
│   └── api/            # Backend (NestJS)
├── packages/
│   └── shared-types/   # DTOs, constantes e funções puras compartilhados entre Web e API
├── .github/workflows/  # tarefas agendadas (cron.yml)
├── docker-compose.yml  # PostgreSQL local
├── REQUIREMENTS.md
├── ARCHITETURE.md
├── CONTRIBUTING.md
└── CLAUDE.md
```

---

## 2. Stack Tecnológica

- **Frontend (`apps/web`):**
  - Next.js 16 (React 19) - App Router
  - Tailwind CSS / Shadcn UI
  - State Management: TanStack Query (estado do servidor) + Zustand (estado do Wizard)
  - Sandpack para os desafios de código; `@react-pdf/renderer` para o certificado

- **Backend (`apps/api`):**
  - NestJS 11
  - Banco de Dados: PostgreSQL 16
  - ORM: TypeORM, com migrations (`migrationsRun`, sem `synchronize`)
  - Autenticação: JWT de acesso curto + refresh token (cookie) com Passport; login com Google opcional
  - AI Engine: SDK oficial do Gemini (`@google/genai`)
  - E-mail: Nodemailer (SMTP) ou Resend (HTTP), com saída em arquivo em desenvolvimento
  - Segurança: Helmet, rate limiting (`@nestjs/throttler`), `hpp`

- **Infra (ambiente de testes):** Neon (PostgreSQL), Render (API), Vercel (web), GitHub Actions (tarefas agendadas). Todos em plano gratuito, sem domínio próprio.

---

## 3. Fluxo de Dados & Integração com Gemini AI

1. **Submissão do Formulário:**
   Next.js (Wizard) -> `POST /api/v1/roadmap/generate` -> NestJS.

2. **Escolha e recorte da trilha (sem IA):**
   A API escolhe uma das 4 trilhas (frontend, backend, fullstack, devops) pela área ou pela afinidade e recorta o conteúdo por regras fixas: o tempo semanal define o tamanho do roadmap e as habilidades que a pessoa já domina entram como concluídas.

3. **Justificativa (IA com reserva):**
   `TrackJustificationService` pede ao Gemini o texto "por que esta área", com tempo limite. Se a IA falhar, demorar ou não houver chave, a justificativa sai de um texto montado por regra.

4. **Persistência & Resposta:**
   O roadmap é gravado como **cópia própria** da trilha, vinculada ao usuário, e a API retorna `RoadmapResponseDto`. Progresso, notas e reajuste atuam nessa cópia.

5. **Reajuste dinâmico:**
   `RoadmapAdjustService` envia ao Gemini o progresso atual e o pedido da pessoa, exige **Structured Output (JSON Schema)** e valida a resposta antes de aplicá-la. Tópicos concluídos nunca são apagados.

6. **Recursos de estudo:**
   Videoaulas e docs vêm do próprio JSON da trilha e valem desde o primeiro dia. Uma fila em segundo plano busca vídeos extras na YouTube Data API, aos poucos, por causa da cota, e os roadmaps antigos recebem os links quando eles chegam.

Regras de arquitetura:
- Toda chamada ao Gemini passa por um serviço isolado na API, nunca direto do controller, para facilitar trocar de provedor.
- A API tenta uma lista de modelos em ordem (`GEMINI_MODELS`), com retry e backoff, e responde 502, 503 ou 504 com orçamento total de tempo.
- O catálogo em `packages/shared-types/src/tracks.ts` diz quais trilhas existem, a área e a tecnologia de cada uma e se está publicada. Uma área pode ter várias trilhas: `targetArea` guarda a área e `trackSlug`, a trilha.
- O conteúdo das trilhas fica em `apps/api/src/tracks/content/*.json`. No boot, a API compara o hash de cada trilha com o banco e, se mudou, atualiza a trilha em uma transação, casando por slug. Tópicos iguais em várias trilhas ficam em `shared-topics.json` e entram na trilha por referência (`{ "use": "<slug>" }`), resolvida na leitura. Roadmaps de usuários não são afetados.

---

## 4. Módulos da API (`apps/api/src`)

| Módulo | Responsabilidade |
|---|---|
| `auth` | cadastro, confirmação de e-mail, login, refresh, logout, Google |
| `tracks` | catálogo de trilhas, sincronização do JSON, escolha e recorte, fila de recursos |
| `roadmap` | geração, reajuste, progresso, notas, quiz, desafios, tempo de estudo, revisão |
| `docs` | leitura de artigos da MDN dentro da plataforma |
| `achievements` | regras e página pública das conquistas |
| `sharing` | roadmap público, visualizações e denúncias |
| `portfolio` | checklist de portfólio |
| `notifications` | preferências e lembretes por e-mail |
| `links` | checagem dos links das trilhas |
| `events` | eventos de produto (ex.: momento de entrada) |
| `admin`, `cron`, `health` | área interna, tarefas agendadas (protegidas por segredo) e saúde |

---

## 5. Modelo de Dados Relacional (resumo)

- **Conta:** `User`, `RefreshToken`, `EmailToken`, `NotificationPreference`
- **Catálogo (fonte: JSON):** `Track`, `TrackModule`, `TrackTopic`, `TrackTopicResource`, `TrackQuizQuestion`, `TrackChallenge`
- **Roadmap do usuário (cópia):** `Roadmap` (userId, targetArea, justification, status: `draft | active | archived`), `Module`, `Topic` (com `kind`: `topic | project`, ligado ao tópico da trilha por `track_topic_id`), `Resource`
- **Estudo:** `StudyDay`, `QuizAttempt`, `ChallengeProgress`, `ReviewCard`
- **Plataforma:** `LinkCheck`, `PortfolioCheck`, `MdnArticle`
- **Legado:** `RoadmapTemplate` (cache de roadmaps gerados pelo Gemini, da primeira versão)

Os campos exatos estão nas entidades em `apps/api/src/**/entities` e nas migrations em `apps/api/src/migrations`.

---

## 6. Contrato compartilhado

`packages/shared-types` concentra DTOs, constantes (áreas, tempos, estilos, status) e funções puras, como a contagem de **etapas** (tópicos de estudo + projetos) usada por API e web. Qualquer mudança de payload começa ali, para que um erro de contrato quebre a compilação dos dois lados.
