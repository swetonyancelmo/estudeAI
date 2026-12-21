// Checklist de portfólio: o que conferir antes de mostrar um projeto. A lista
// mora aqui para a API validar os ids e o web desenhar os mesmos itens. Os ids
// ficam gravados no banco: mude o texto à vontade, não o id.
export const PORTFOLIO_CHECKLIST = [
  {
    id: "readme",
    title: "O README explica o que o projeto faz",
    hint: "Um parágrafo no topo: o que é, para quem e o que dá para fazer.",
  },
  {
    id: "run-instructions",
    title: "O README ensina a rodar",
    hint: "Pré-requisitos e comandos, na ordem. Teste em uma cópia recém-clonada.",
  },
  {
    id: "screenshot",
    title: "Há uma imagem do projeto funcionando",
    hint: "Uma captura de tela, um GIF ou um exemplo da saída no terminal.",
  },
  {
    id: "deploy",
    title: "O projeto está no ar e o link está no README",
    hint: "Abra o link em uma janela anônima. Se não for um site, mostre como testar.",
  },
  {
    id: "commits",
    title: "As mensagens de commit dizem o que mudou",
    hint: "“adiciona filtro por categoria” diz algo; “update” não diz.",
  },
  {
    id: "no-secrets",
    title: "Nenhuma chave ou senha no repositório",
    hint: "Olhe também o histórico. Se uma chave já foi enviada, gere outra e revogue a antiga.",
  },
  {
    id: "env-example",
    title: "As variáveis de ambiente estão documentadas",
    hint: "Um .env.example com os nomes e sem os valores reais.",
  },
  {
    id: "gitignore",
    title: "Só o que precisa está versionado",
    hint: "Dependências (node_modules), pastas de build (dist, target) e arquivos .env ficam no .gitignore.",
  },
  {
    id: "repo-about",
    title: "O repositório tem descrição no GitHub",
    hint: "Uma frase e o link do projeto na seção About.",
  },
] as const;

export type PortfolioItemId = (typeof PORTFOLIO_CHECKLIST)[number]["id"];

export const PORTFOLIO_ITEM_IDS: readonly PortfolioItemId[] =
  PORTFOLIO_CHECKLIST.map((item) => item.id);

/** `GET /portfolio/checklist` e resposta do `PUT`. */
export interface PortfolioChecklistDto {
  completed: PortfolioItemId[];
}

/** `PUT /portfolio/checklist/:itemId`. */
export interface UpdatePortfolioItemRequestDto {
  done: boolean;
}
