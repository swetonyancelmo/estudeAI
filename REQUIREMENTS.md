# Requirements Specification (PRD) - estudeAI

> **Status (dez/2026):** ambiente de testes, em planos gratuitos. FR-01 a FR-04 estão implementados. O FR-02 mudou de desenho: o roadmap vem de trilhas curadas, e não é mais gerado pelo Gemini nem guardado em cache (detalhes abaixo). Os FR-05 a FR-09 foram acrescentados depois da primeira versão e também estão implementados.

## 1. Visão Geral do Produto
O **estudeAI** é uma plataforma educacional que diagnostica o perfil, a disponibilidade e as preferências de estudantes de programação e monta um roadmap de estudos personalizado para o desenvolvimento Web (Frontend, Backend, Fullstack ou DevOps). O conteúdo vem de trilhas curadas e revisadas; a IA (Gemini) fica na justificativa da trilha e no reajuste do roadmap.

---

## 2. Personas & Objetivos
- **Estudante Iniciante:** Deseja ingressar na área Web sem se sentir sobrecarregado com excesso de conteúdos. Busca um plano de ação personalizado e direto ao ponto.
- **Estudante em Evolução:** Já possui um roadmap ativo, acompanha seu progresso marcando tarefas e ajusta o ritmo de estudo conforme sua rotina semanal muda.

---

## 3. Requisitos Funcionais (FR)

### FR-01: Diagnóstico Dinâmico (Wizard)
- **FR-01.1:** O formulário apresenta o formato Wizard (uma pergunta por tela/step).
- **FR-01.2:** As perguntas coletam: objetivo (mercado ou startup), área desejada (Frontend, Backend, Fullstack, DevOps ou "ainda não sei"), afinidade (visual, lógica ou infraestrutura; só aparece quando a pessoa não sabe a área), o que já sabe (12 habilidades ou "estou começando do zero"), tempo semanal (5h, 15h ou 30h+) e estilo de aprendizado (prático, teórico ou audiovisual).
- **FR-01.3:** O usuário pode navegar entre os passos anteriores para ajustar respostas antes do envio.
- **FR-01.4:** A landing pergunta em que momento a pessoa está (do zero, já sabe algo, já trabalha) e o diagnóstico abre com algumas respostas marcadas.

### FR-02: Recomendação e Gerenciamento do Roadmap
- **FR-02.1:** O sistema escolhe a trilha pela área informada (ou pela afinidade, quando a área é "ainda não sei") e **recorta** o conteúdo para a pessoa por regras fixas: menos tempo semanal gera um roadmap mais enxuto, e os tópicos das habilidades que ela já domina entram concluídos. A geração é instantânea e não depende de IA.
- **FR-02.2:** *(substituído)* O desenho original previa cache de roadmaps pré-gerados pelo Gemini. Foi trocado por **trilhas curadas** (4 JSONs versionados no repositório e sincronizados com o banco ao subir a API). A tabela de cache (`roadmap_templates`) ficou como legado.
- **FR-02.3:** A IA (Gemini API) escreve a **justificativa** da trilha escolhida. Se a IA falhar ou demorar, a justificativa sai de um texto montado por regra, e a geração nunca falha por causa dela.
- **FR-02.4:** O usuário pode rejeitar a sugestão gerada e refazer o formulário a qualquer momento, e pode excluir um roadmap.
- **FR-02.5:** Cada módulo termina com um projeto prático (checkpoint) e o roadmap mostra a duração estimada no ritmo informado.

### FR-03: Autenticação e Persistência
- **FR-03.1:** O usuário cria conta e se autentica por e-mail e senha (com confirmação de e-mail e política de senha) ou pelo Google (opcional).
- **FR-03.2:** O roadmap gerado fica vinculado à conta do usuário autenticado, como uma cópia própria da trilha.
- **FR-03.3:** O usuário marca e desmarca tópicos como concluídos, e o progresso é exibido em porcentagem de etapas (tópicos de estudo mais projetos).

### FR-04: Reajuste Dinâmico de Ritmo
- **FR-04.1:** O usuário pode solicitar o reajuste do roadmap ativo (ex: "Tenho menos tempo esta semana", "Quero acelerar o módulo atual").
- **FR-04.2:** A IA reorganiza apenas o que falta, **mantendo o progresso já efetuado**: tópicos concluídos nunca são apagados. A resposta da IA é validada antes de ser aplicada.

### FR-05: Estudo por tópico
- **FR-05.1:** Cada tópico oferece videoaulas curadas do YouTube (até 4), documentação oficial (como MDN, lida dentro da plataforma) e artigos, com os links validados antes de entrar. Vídeos adicionais podem ser buscados em segundo plano pela YouTube Data API, respeitando a cota.
- **FR-05.2:** O usuário acompanha o status de cada material (não iniciado, em andamento, concluído), escreve notas por tópico e tem o tempo de estudo registrado.

### FR-06: Prática e revisão
- **FR-06.1:** Cada tópico pode ter um quiz com explicação da resposta.
- **FR-06.2:** Tópicos de JavaScript, DOM e React podem ter desafios de código, com editor e testes no navegador.
- **FR-06.3:** Há uma fila de revisão dos tópicos já estudados.

### FR-07: Engajamento
- **FR-07.1:** Conquistas, com página pública de cada uma.
- **FR-07.2:** Estatísticas e evolução do estudo ao longo do tempo.
- **FR-07.3:** Lembretes por e-mail, com horário escolhido pela pessoa e descadastro em um clique.
- **FR-07.4:** Certificado (PDF) de conclusão do roadmap.

### FR-08: Compartilhamento e portfólio
- **FR-08.1:** O usuário pode publicar o roadmap por link público, escolher se mostra o progresso e despublicar. Visitantes podem denunciar um roadmap publicado.
- **FR-08.2:** Páginas públicas das trilhas e dos projetos, com sitemap.
- **FR-08.3:** Checklist de portfólio para a pessoa acompanhar o que falta nos projetos dela.

### FR-09: Operação
- **FR-09.1:** Área interna, restrita por e-mail, com relatório de links, métricas e moderação de roadmaps denunciados.
- **FR-09.2:** Tarefas agendadas (checagem de links e lembretes) chamadas por rotas protegidas por segredo.

---

## 4. Requisitos Não Funcionais (NFR)

- **NFR-01 (Contrato tipado):** As respostas da IA são JSON estrito, validado antes de uso, e o front consome DTOs compartilhados sem parsing manual.
- **NFR-02 (Escalabilidade):** Monorepo com desacoplamento total entre Next.js e NestJS, e contrato único em `packages/shared-types`.
- **NFR-03 (Experiência de Uso):** Interface responsiva e moderna, com transições suaves entre os passos do formulário.
- **NFR-04 (Segurança):** JWT de acesso curto com refresh em cookie, limite de requisições, headers de segurança, política de senha e proteção das rotas internas.
- **NFR-05 (Custo e cotas):** O sistema roda em planos gratuitos. Chamadas a APIs com cota (YouTube, Gemini) têm teto de tempo e de quantidade, e a falha de uma delas não derruba a geração do roadmap.
- **NFR-06 (Resiliência da IA):** Chamadas ao Gemini têm tempo limite, nova tentativa e lista de modelos de reserva. Erros viram respostas HTTP claras (502, 503 ou 504).
