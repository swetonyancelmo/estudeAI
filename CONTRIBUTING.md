# Contribuindo com o estudeAI

Obrigado pelo interesse! O estudeAI é um projeto em **ambiente de testes** e muita coisa ainda vai mudar. A contribuição que mais ajuda hoje é de **conteúdo** (trilhas, módulos, quizzes, videoaulas), mas código, correções e ideias também são bem-vindos.

## Antes de começar

1. Abra uma **issue** descrevendo o que você quer fazer, principalmente se for algo grande (nova trilha, mudança no wizard, mudança no banco). Assim a gente evita trabalho repetido ou fora da direção do projeto.
2. Para correções pequenas (typo, link quebrado, bug claro) pode abrir o PR direto.
3. Leia o [`README.md`](README.md) para rodar o projeto e a seção "Contribuindo com conteúdo" abaixo para entender como as trilhas funcionam.

## Rodando localmente

Pré-requisitos: Node 22.12+, pnpm e Docker.

```bash
pnpm install
docker compose up -d
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

Para a maioria das contribuições você **não precisa** de chave do Gemini, do YouTube, e-mail ou Google. Defina só `JWT_ACCESS_SECRET` no `apps/api/.env`. Nunca commite chaves nem o `.env`.

## Contribuindo com conteúdo

As trilhas ficam em `apps/api/src/tracks/content/*.json` e são a fonte de verdade: mudar uma trilha é editar o JSON em um PR. Ao subir, a API compara o hash da trilha e atualiza o banco sozinha.

Cada trilha tem `modules`, cada módulo tem `topics` e um `project`. Um tópico tem, entre outros campos:

| Campo | O que é |
|---|---|
| `slug`, `title` | identificador único na trilha e título |
| `level`, `required` | nível (`iniciante`...) e se é obrigatório |
| `estimatedHours` | horas estimadas |
| `knownSkill` | habilidade do wizard que, se a pessoa já domina, marca o tópico como concluído |
| `prerequisites` | slugs de tópicos anteriores |
| `docs` | links de documentação oficial |
| `quiz` | perguntas com 4 alternativas, `answerIndex` e `explanation` |
| `videos` | até 4 vídeos, `{ title, url, channel }` com `url` no formato `https://www.youtube.com/watch?v=<id>` |

Trilha nova entra em `TRACK_CATALOG` (`packages/shared-types/src/tracks.ts`) com `published: false` até o conteúdo estar completo e revisado.

Tópicos que não dependem da tecnologia da trilha (Git, HTTP e SQL no Backend; HTML, CSS, JavaScript e TypeScript no Frontend) podem ser escritos uma vez só, em `shared-topics.json`. Cada slug aparece uma vez no arquivo: se duas trilhas têm versões próprias do mesmo tópico (o Frontend tem as suas de Git e terminal, por exemplo), só uma delas pode ir para lá. A trilha os usa com `{ "use": "<slug>" }` no lugar do tópico, e pode trocar apenas `prerequisites` e `required`. Corrigir um tópico ali corrige todas as trilhas que o usam.

Regras que a validação cobra (veja `apps/api/src/tracks/track-content.spec.ts`): slugs únicos, pré-requisitos existentes e anteriores, nenhum tópico obrigatório dependendo de opcional, campos e valores dentro do combinado.

Ferramentas para ajudar (rodam em `apps/api`; algumas usam o Gemini e gastam cota da sua chave):

```bash
pnpm --filter api content:scan            # procura texto corrompido nos JSONs
pnpm --filter api links:check             # confere se os links respondem
pnpm --filter api docs:curate <trilha>    # sugere docs oficiais (Gemini) e valida os links
pnpm --filter api quiz:curate <trilha>    # sugere quizzes (Gemini)
pnpm --filter api videos list <trilha>    # lista os tópicos para você pedir sugestões de vídeo a uma IA
pnpm --filter api videos import <trilha> <arquivo.json>   # valida e grava videoaulas
```

Pode usar IA para gerar candidatos, mas **você é responsável pelo que entra**: confira cada link e cada vídeo, revise o texto e leia o diff antes de abrir o PR. Conteúdo gerado e não revisado não será aceito.

Conteúdo que adiciona valor agora:

- **Novas linguagens para o Backend** (hoje só Node.js): Go, Java e outras
- Novos roadmaps além dos 4 existentes
- Mais quizzes, desafios de código e videoaulas nos tópicos que têm pouco
- Correção de links quebrados ou desatualizados

Só use material que você pode compartilhar: links para fontes públicas, nunca cópia de cursos pagos. Textos que você escrever entram sob a licença do projeto (MIT).

## Contribuindo com código

- **Contrato primeiro:** se o endpoint ou o payload muda, atualize o DTO em `packages/shared-types` **no mesmo PR**. Web e API usam os mesmos tipos.
- **IA isolada:** chamadas ao Gemini ficam em serviços próprios na API (por exemplo `TrackJustificationService` e `RoadmapAdjustService`), nunca direto no controller.
- **Nunca apague tópicos concluídos** ao reajustar um roadmap. O progresso da pessoa tem que ser preservado.
- **Banco:** mudanças de schema entram como migration em `apps/api/src/migrations`, nunca com `synchronize`. Use `pnpm --filter api migration:generate`.
- **Testes:** serviços da API novos ou alterados precisam de teste unitário. O front ainda não tem testes, então descreva no PR como você validou.
- **Segurança:** não adicione dependência sem necessidade e não exponha segredos. Mudanças em autenticação, cookies ou headers pedem cuidado extra na revisão.

Antes de abrir o PR, rode:

```bash
pnpm --filter api test
pnpm --filter api lint
pnpm --filter web lint
pnpm build
```

## Fluxo do PR

1. Faça um fork e crie uma branch a partir da `main`: `feat/nome-curto`, `fix/nome-curto`, `content/nome-curto` ou `docs/nome-curto`.
2. Faça commits pequenos, com mensagens no estilo do projeto: `tipo(escopo): resumo`, em português (por exemplo `feat(wizard): nova pergunta de tempo` ou `content(backend): módulo de Go`).
3. Abra o PR para a `main` explicando **o que mudou e por quê**. Para mudança visual, anexe um print.
4. Um PR faz uma coisa. Se tem duas mudanças sem relação, abra dois.
5. Esteja pronto para ajustar após a revisão. Quem mantém o projeto faz o merge.

## Uso de IA nas contribuições

Pode usar. O próprio projeto foi construído com IA, guiado por especificação (requisitos e arquitetura escritos antes, etapas pequenas com testes). Só pedimos o mesmo cuidado: entenda o que você está enviando, rode os testes e revise o diff. PR que você não consegue explicar não será aceito.

## Reportando problemas

- **Bug ou sugestão:** abra uma issue com os passos para reproduzir, o que esperava e o que aconteceu. Se for no site, diga o navegador e anexe um print.
- **Vulnerabilidade de segurança:** não abra issue pública. Use o aviso de segurança privado do GitHub (aba *Security* do repositório) ou fale diretamente com o mantenedor.
- **O site está lento ou fora do ar:** é esperado em parte. O ambiente de testes roda em planos gratuitos, e a API do Render "dorme" sem tráfego; a primeira carga pode levar cerca de um minuto.

## Conduta

Seja respeitoso e paciente, principalmente com quem está começando em programação, que é o público do projeto. Críticas são sobre o código e o conteúdo, nunca sobre a pessoa. Comportamento abusivo ou discriminatório leva a bloqueio.

## Licença

Ao contribuir, você concorda que sua contribuição será licenciada sob a [licença MIT](LICENSE) do projeto.
