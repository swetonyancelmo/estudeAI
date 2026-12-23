<p align="center">
  <img src="apps/web/public/brand/estudeai-horizontal-light.svg" alt="estudeAI" width="360">
</p>

Plataforma que monta um **roadmap de estudos personalizado** de Frontend, Backend, Fullstack ou DevOps. A pessoa responde a um diagnóstico rápido (objetivo, área, o que já sabe, tempo por semana e estilo de aprendizado), a API recorta uma trilha curada para ela, e depois ela acompanha o progresso e pode pedir um reajuste quando a rotina muda.

> **Status: ambiente de testes.** O projeto ainda não está em produção de verdade. Roda nos planos gratuitos do Neon (banco), Render (API) e Vercel (web), sem domínio próprio, então pode ficar lento ou instável (a API do Render "dorme" sem tráfego e a primeira carga pode demorar cerca de um minuto).
>
> - Site: <https://estude-ai-ten.vercel.app>
> - Código: <https://github.com/swetonyancelmo/estudeAI>

**NestJS · TypeORM · PostgreSQL · Gemini (`@google/genai`) · Next.js · TanStack Query · Zustand · pnpm workspaces**

## O que faz

- **Diagnóstico em etapas** (wizard) que define a área, o ritmo, o formato preferido de estudo e o que a pessoa já domina
- **Trilhas curadas no banco:** o conteúdo de cada área é revisado e versionado no repositório (`apps/api/src/tracks/content`), e não gerado a cada pedido. O Frontend tem React e Angular, e o Backend tem Node.js, Java (Spring Boot), Python (FastAPI) e C# (ASP.NET Core), escolhidos no wizard; os tópicos comuns de cada área ficam num arquivo compartilhado
- **Recorte por pessoa, sem IA:** menos tempo por semana dá um roadmap mais enxuto, e os tópicos do que a pessoa já sabe entram concluídos
- **Projeto prático em cada módulo** e duração estimada em semanas, no ritmo que a pessoa informou
- **Justificativa escrita por IA** (Gemini), com um texto por regra de reserva: a geração nunca falha por erro de IA
- **Progresso por usuário:** marcar tópicos como concluídos e voltar depois
- **Reajuste dinâmico:** a IA reorganiza só o que falta, sem apagar o que já foi concluído
- **Recursos por tópico:** videoaulas curadas do YouTube no próprio JSON da trilha, documentação oficial (MDN e outras) e, como complemento, vídeos buscados pela YouTube Data API em segundo plano por causa da cota. Todos os links são validados antes de salvar
- **Quizzes por tópico** com explicação da resposta
- **Desafios de código** nos tópicos de JavaScript, DOM e React, com editor e testes no navegador (Sandpack)
- **Conquistas, evolução e revisão** para acompanhar o estudo ao longo do tempo
- **Compartilhamento** do roadmap por link público e página de portfólio
- **Lembretes por e-mail** (Nodemailer ou Resend) e **login com Google** (opcional)

## Decisões técnicas

- **Conteúdo curado em vez de gerado:** a escolha da trilha e o recorte são regras fixas e testáveis. A IA fica onde agrega: a justificativa e o reajuste.
- **IA isolada em serviços próprios** (`TrackJustificationService`, `RoadmapAdjustService`): o controller nunca chama o Gemini diretamente, o que facilita trocar de provedor.
- **Contrato compartilhado** em `packages/shared-types`: web e API usam os mesmos DTOs, então uma mudança de payload quebra a compilação dos dois lados.
- **A geração não espera pelos recursos:** os links são buscados por uma fila em segundo plano, e os roadmaps criados antes recebem os links quando eles chegam.
- **Segurança:** JWT de acesso curto com refresh, rate limiting, Helmet e proteção contra poluição de parâmetros.
- **Tarefas agendadas pelo GitHub Actions** (`.github/workflows/cron.yml`): lembretes por e-mail e checagem de links chamam rotas `/cron/*` protegidas por `CRON_SECRET`, porque o cron do plano gratuito da Vercel roda no máximo uma vez por dia.

Os requisitos estão em [`REQUIREMENTS.md`](REQUIREMENTS.md) e a arquitetura em [`ARCHITETURE.md`](ARCHITETURE.md).

## Estrutura

```
apps/
  api/        NestJS: auth, tracks (trilhas e conteúdo), roadmap (geração, reajuste, recursos),
              achievements, sharing, portfolio, notifications, cron, admin
  web/        Next.js (App Router): login, wizard, dashboard, roadmap, trilhas, portfólio
packages/
  shared-types/   DTOs compartilhados entre web e api
```

## Como rodar

Pré-requisitos: Node 22.12+, pnpm e Docker.

```bash
pnpm install
docker compose up -d                              # PostgreSQL 16 na porta 5432
cp apps/api/.env.example apps/api/.env            # preencha JWT_ACCESS_SECRET e GEMINI_API_KEY
cp apps/web/.env.example apps/web/.env.local
pnpm dev                                          # API em :3001 e web em :3000
```

As migrations rodam sozinhas quando a API sobe (`migrationsRun`). As trilhas dos JSONs são gravadas no banco na inicialização.

O que é opcional:

- `YOUTUBE_API_KEY`: sem ela o roadmap continua sendo gerado, só sem os vídeos buscados em segundo plano (as videoaulas curadas do JSON continuam valendo).
- `GEMINI_API_KEY`: sem ela a justificativa sai de um texto montado por regra, mas o reajuste dinâmico precisa dela.
- E-mail (`EMAIL_TRANSPORT`): vazio em desenvolvimento, as mensagens viram arquivos em `.outbox`.
- Login com Google: precisa de `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_CALLBACK_URL` na API e de `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` no web.

Nunca commite chaves. Todas as variáveis estão documentadas nos `.env.example`.

## Testes

```bash
pnpm --filter api test        # testes unitários da API
pnpm --filter api build       # compila a API
pnpm --filter web lint        # lint do front
pnpm build                    # build de tudo
```

Os testes da API cobrem escolha e recorte da trilha, validação do conteúdo das trilhas, justificativa e reajuste com IA, progresso, conquistas, compartilhamento, recursos e autenticação. O front ainda não tem testes automatizados.

## Próximos passos

- **Ampliar as trilhas existentes:** o Frontend já tem React e Angular, e o Backend, Node.js, Java, Python e C#. Novas tecnologias entram pelo mesmo caminho: catálogo com `published: false`, conteúdo completo e depois a publicação
- **Mais roadmaps** além de Frontend, Backend, Fullstack e DevOps
- Testes E2E do fluxo do wizard no front
- Domínio próprio e saída do ambiente de testes

## Contribuindo

Contribuições são bem-vindas, principalmente de conteúdo (novas trilhas, módulos, quizzes e videoaulas). Leia o [`CONTRIBUTING.md`](CONTRIBUTING.md) antes de abrir um PR.

## Licença

[MIT](LICENSE).
