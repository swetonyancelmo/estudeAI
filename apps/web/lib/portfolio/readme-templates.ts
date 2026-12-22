import type { TrackSlug } from "@estudeai/shared-types";

/**
 * Modelos de README, um por trilha. O texto entre [colchetes] é para a pessoa
 * substituir. As seções acompanham o checklist de portfólio.
 */
export const README_TEMPLATES: Record<TrackSlug, string> = {
  frontend: `# [Nome do projeto]

[Uma ou duas frases: o que é, para quem e o que dá para fazer.]

**No ar:** [link]

![Tela principal](docs/tela.png)

## O que dá para fazer

- [Funcionalidade 1]
- [Funcionalidade 2]
- [Funcionalidade 3]

## Tecnologias

- [Ex.: React, TypeScript, Vite]

## Como rodar

Pré-requisito: Node.js [versão].

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
npm install
cp .env.example .env   # preencha as variáveis
npm run dev
\`\`\`

## Variáveis de ambiente

| Nome | Para que serve |
|---|---|
| \`[NOME]\` | [descrição] |

## O que aprendi

- [Um problema que apareceu e como você resolveu]
`,
  "frontend-angular": `# [Nome do projeto]

[Uma ou duas frases: o que é, para quem e o que dá para fazer.]

**No ar:** [link]

![Tela principal](docs/tela.png)

## O que dá para fazer

- [Funcionalidade 1]
- [Funcionalidade 2]
- [Funcionalidade 3]

## Tecnologias

- [Ex.: Angular, TypeScript, Angular Material]

## Como rodar

Pré-requisito: Node.js [versão].

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
npm install
npm start   # abre em http://localhost:4200
\`\`\`

## Configuração

O endereço da API fica em \`src/environments/environment.ts\`: [o que trocar para apontar para outra API].

## O que aprendi

- [Um problema que apareceu e como você resolveu]
`,
  backend: `# [Nome da API]

[Uma ou duas frases: que problema a API resolve e quem a usaria.]

**No ar:** [link da API ou da documentação]

## Rotas principais

| Método | Rota | O que faz |
|---|---|---|
| GET | \`/[recurso]\` | [descrição] |
| POST | \`/[recurso]\` | [descrição] |

Exemplo:

\`\`\`bash
curl -X POST [url]/[recurso] \\
  -H "Content-Type: application/json" \\
  -d '{ "[campo]": "[valor]" }'
\`\`\`

## Tecnologias

- [Ex.: Node.js, NestJS, PostgreSQL]

## Como rodar

Pré-requisitos: Node.js [versão] e Docker.

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
npm install
cp .env.example .env   # preencha as variáveis
docker compose up -d   # sobe o banco
npm run [comando-das-migrations]
npm run dev
\`\`\`

## Testes

\`\`\`bash
npm test
\`\`\`

## Variáveis de ambiente

| Nome | Para que serve |
|---|---|
| \`DATABASE_URL\` | conexão com o banco |

## Decisões

- [Uma escolha que você fez e por quê]
`,
  "backend-java": `# [Nome da API]

[Uma ou duas frases: que problema a API resolve e quem a usaria.]

**No ar:** [link da API ou da documentação do Swagger]

## Rotas principais

| Método | Rota | O que faz |
|---|---|---|
| GET | \`/[recurso]\` | [descrição] |
| POST | \`/[recurso]\` | [descrição] |

Exemplo:

\`\`\`bash
curl -X POST [url]/[recurso] \\
  -H "Content-Type: application/json" \\
  -d '{ "[campo]": "[valor]" }'
\`\`\`

## Tecnologias

- [Ex.: Java 21, Spring Boot, Spring Data JPA, PostgreSQL, Flyway]

## Como rodar

Pré-requisitos: JDK [versão] e Docker. O Maven Wrapper (\`./mvnw\`) já vem no projeto.

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
docker compose up -d   # sobe o banco
./mvnw spring-boot:run   # as migrations do Flyway rodam ao iniciar
\`\`\`

## Testes

\`\`\`bash
./mvnw test
\`\`\`

## Variáveis de ambiente

| Nome | Para que serve |
|---|---|
| \`SPRING_DATASOURCE_URL\` | conexão com o banco |
| \`SPRING_DATASOURCE_USERNAME\` e \`SPRING_DATASOURCE_PASSWORD\` | credenciais do banco |

## Decisões

- [Uma escolha que você fez e por quê]
`,
  "backend-python": `# [Nome da API]

[Uma ou duas frases: que problema a API resolve e quem a usaria.]

**No ar:** [link da API ou da documentação em /docs]

## Rotas principais

| Método | Rota | O que faz |
|---|---|---|
| GET | \`/[recurso]\` | [descrição] |
| POST | \`/[recurso]\` | [descrição] |

Exemplo:

\`\`\`bash
curl -X POST [url]/[recurso] \\
  -H "Content-Type: application/json" \\
  -d '{ "[campo]": "[valor]" }'
\`\`\`

## Tecnologias

- [Ex.: Python 3.14, FastAPI, SQLAlchemy, Alembic, PostgreSQL]

## Como rodar

Pré-requisitos: [uv](https://docs.astral.sh/uv/) e Docker. O uv instala a versão certa do Python.

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
cp .env.example .env
docker compose up -d   # sobe o banco
uv sync
uv run alembic upgrade head
uv run fastapi dev   # http://localhost:8000/docs
\`\`\`

## Testes

\`\`\`bash
uv run pytest
\`\`\`

## Variáveis de ambiente

| Nome | Para que serve |
|---|---|
| \`DATABASE_URL\` | conexão com o banco |
| \`SECRET_KEY\` | assinatura dos tokens JWT |

## Decisões

- [Uma escolha que você fez e por quê]
`,
  "backend-csharp": `# [Nome da API]

[Uma ou duas frases: que problema a API resolve e quem a usaria.]

**No ar:** [link da API ou da documentação OpenAPI]

## Rotas principais

| Método | Rota | O que faz |
|---|---|---|
| GET | \`/[recurso]\` | [descrição] |
| POST | \`/[recurso]\` | [descrição] |

Exemplo:

\`\`\`bash
curl -X POST [url]/[recurso] \\
  -H "Content-Type: application/json" \\
  -d '{ "[campo]": "[valor]" }'
\`\`\`

## Tecnologias

- [Ex.: C# 14, .NET 10, ASP.NET Core, Entity Framework Core, PostgreSQL]

## Como rodar

Pré-requisitos: [SDK do .NET 10](https://learn.microsoft.com/pt-br/dotnet/core/install/) e Docker.

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
docker compose up -d   # sobe o banco
dotnet tool restore
dotnet ef database update
dotnet run --project [Projeto.Api]   # a URL aparece no terminal
\`\`\`

## Testes

\`\`\`bash
dotnet test
\`\`\`

## Variáveis de ambiente

| Nome | Para que serve |
|---|---|
| \`ConnectionStrings__Default\` | conexão com o banco |
| \`Jwt__Key\` | assinatura dos tokens JWT |

## Decisões

- [Uma escolha que você fez e por quê]
`,
  fullstack: `# [Nome do produto]

[Uma ou duas frases: que problema resolve e para quem.]

**No ar:** [link]
**Conta de teste:** [e-mail e senha criados só para demonstração]

![Tela principal](docs/tela.png)

## O que dá para fazer

- [Funcionalidade 1]
- [Funcionalidade 2]

## Como está montado

| Parte | Tecnologia | Pasta |
|---|---|---|
| Interface | [Ex.: Next.js] | \`[pasta]\` |
| API | [Ex.: NestJS] | \`[pasta]\` |
| Banco | [Ex.: PostgreSQL] | |

## Como rodar

Pré-requisitos: Node.js [versão] e Docker.

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
npm install
cp .env.example .env   # preencha as variáveis
docker compose up -d   # sobe o banco
npm run dev
\`\`\`

## Variáveis de ambiente

| Nome | Onde é usada | Para que serve |
|---|---|---|
| \`[NOME]\` | [API ou interface] | [descrição] |

## Decisões

- [Uma escolha que você fez e por quê]
`,
  devops: `# [Nome do projeto]

[Uma ou duas frases: o que este repositório automatiza ou coloca no ar.]

## Arquitetura

[Descreva em poucas linhas o caminho do código até a produção, ou inclua um diagrama.]

![Diagrama](docs/diagrama.png)

## Ferramentas

- [Ex.: Docker, GitHub Actions, Terraform]

## Pré-requisitos

- [Ferramenta e versão]
- [Conta e permissões necessárias]

## Como rodar

\`\`\`bash
git clone [url-do-repositorio]
cd [pasta]
cp .env.example .env   # preencha as variáveis
[comando para subir]
\`\`\`

Como saber que funcionou: [comando ou endereço e o resultado esperado].

## Como desfazer

\`\`\`bash
[comando que remove tudo, para não gerar custo]
\`\`\`

## Segredos

Nenhum segredo fica no repositório. [Onde eles são guardados.]

## Problemas que encontrei

- [Problema, causa e solução]
`,
};
