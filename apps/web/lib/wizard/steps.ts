import {
  TARGET_AREAS,
  TECHNOLOGY_NAMES,
  UNDECIDED_AREA,
  UNDECIDED_TECHNOLOGY,
  hasTechnologyChoice,
  publishedTracks,
  type TargetArea,
  type TrackCatalogEntry,
  type Affinity,
  type KnownSkill,
  type LearningGoal,
  type LearningStyle,
  type WeeklyTime,
  type WizardAnswers,
  type WizardArea,
  type WizardTechnology,
} from "@estudeai/shared-types";

/**
 * Configuração declarativa do wizard (FR-01.1: uma pergunta por tela).
 * Cada step mapeia para exatamente um campo de WizardAnswers; renderização,
 * navegação e barra de progresso derivam deste array — sem lógica por-tela.
 *
 * Dois formatos de pergunta: `single` (uma opção, avança sozinho) e `multi`
 * (várias opções, com uma saída explícita "nenhuma"). Um step pode ser
 * condicional (`when`): o caminho de quem já sabe a área tem uma pergunta a
 * menos — por isso quem consome usa `visibleSteps`, nunca o array cru.
 */
/** Nome curto de cada parada do diagnóstico (landing e linha do wizard). */
export const STEP_SHORT_LABELS: Record<keyof WizardAnswers, string> = {
  goal: "Objetivo",
  area: "Área",
  affinity: "Afinidade",
  technology: "Tecnologia",
  knownSkills: "Bagagem",
  weeklyTime: "Tempo",
  learningStyle: "Estilo",
};

export interface StepOption<V extends string> {
  value: V;
  label: string;
  hint: string;
}

/** Campos de escolha única — todos menos a lista de habilidades. */
export type SingleField = Exclude<keyof WizardAnswers, "knownSkills">;

interface StepBase {
  title: string;
  subtitle: string;
  /** Aviso curto para a landing, quando a pergunta não é feita a todo mundo. */
  note?: string;
  /** Ausente = sempre aparece. */
  when?: (answers: Partial<WizardAnswers>) => boolean;
}

export interface SingleStepConfig<K extends SingleField = SingleField>
  extends StepBase {
  kind: "single";
  /** Chave do campo em WizardAnswers — também usada como key de animação. */
  field: K;
  /** Todas as opções possíveis (landing e rótulos). */
  options: ReadonlyArray<StepOption<NonNullable<WizardAnswers[K]>>>;
  /** As opções que ESTA pessoa vê, quando dependem de respostas anteriores. */
  optionsFor?: (
    answers: Partial<WizardAnswers>,
  ) => ReadonlyArray<StepOption<NonNullable<WizardAnswers[K]>>>;
}

export interface MultiStepConfig extends StepBase {
  kind: "multi";
  field: "knownSkills";
  options: ReadonlyArray<StepOption<KnownSkill>>;
  /** As opções que ESTA pessoa vê, quando dependem de respostas anteriores. */
  optionsFor?: (answers: Partial<WizardAnswers>) => ReadonlyArray<StepOption<KnownSkill>>;
  /** A resposta "nenhuma": limpa a seleção e ainda conta como respondida. */
  none: { label: string; hint: string };
}

export type WizardStepConfig = SingleStepConfig | MultiStepConfig;

// Tipa cada entrada com sua própria chave sem alargar para a união toda.
function single<K extends SingleField>(
  config: Omit<SingleStepConfig<K>, "kind">,
): SingleStepConfig<K> {
  return { kind: "single", ...config };
}

const UNDECIDED_TECHNOLOGY_OPTION: StepOption<WizardTechnology> = {
  value: UNDECIDED_TECHNOLOGY,
  label: "Não sei, escolham por mim",
  hint: "Você recebe a trilha mais indicada para começar nesta área.",
};

/** Opções de tecnologia vindas do catálogo: a pergunta acompanha o que é publicado. */
function technologyOptions(
  areas: ReadonlyArray<TargetArea>,
): ReadonlyArray<StepOption<WizardTechnology>> {
  return [
    UNDECIDED_TECHNOLOGY_OPTION,
    ...areas.flatMap((area) =>
      publishedTracks(area).flatMap((track) =>
        track.technology
          ? [{ value: track.technology, label: TECHNOLOGY_NAMES[track.technology], hint: track.hint ?? "" }]
          : [],
      ),
    ),
  ];
}

const WIZARD_SKILL_OPTIONS: ReadonlyArray<StepOption<KnownSkill>> = [
  { value: "logica-programacao", label: "Lógica de programação", hint: "Resolve exercícios com variáveis, condições, laços e funções." },
  { value: "html-css", label: "HTML e CSS", hint: "Monta uma página com HTML semântico e layout responsivo em CSS." },
  { value: "javascript", label: "JavaScript", hint: "Escreve funções, manipula arrays e objetos e usa async/await." },
  { value: "typescript", label: "TypeScript", hint: "Tipa props, funções e objetos sem recorrer a any." },
  { value: "git", label: "Git", hint: "Faz commit, branch e pull request sem consultar." },
  { value: "terminal-linux", label: "Terminal Linux", hint: "Navega em pastas, edita arquivos e roda comandos sem interface gráfica." },
  { value: "sql", label: "SQL", hint: "Escreve SELECT com JOIN, filtros e agrupamentos." },
  { value: "http-apis", label: "HTTP e APIs", hint: "Entende métodos, status e consome uma API REST com JSON." },
  { value: "react", label: "React", hint: "Cria componentes com estado, props e efeitos." },
  { value: "angular", label: "Angular", hint: "Cria componentes com sinais, usa serviços e rotas e consome APIs com HttpClient." },
  { value: "nodejs", label: "Node.js", hint: "Sobe um servidor HTTP com rotas e lê variáveis de ambiente." },
  { value: "java", label: "Java", hint: "Escreve classes, usa coleções e trata exceções sem consultar." },
  { value: "python", label: "Python", hint: "Escreve funções e classes, usa listas e dicionários e trata exceções." },
  { value: "csharp", label: "C#", hint: "Escreve classes e métodos, usa List e Dictionary e trata exceções." },
  { value: "docker", label: "Docker", hint: "Escreve um Dockerfile e sobe serviços com docker compose." },
  { value: "cloud", label: "Nuvem", hint: "Já publicou uma aplicação num provedor de nuvem." },
];

/**
 * A trilha que a pessoa vai receber, quando já dá para saber: a da tecnologia
 * escolhida ou, sem escolha, a padrão da área. Nula para quem não sabe a área.
 */
function trackFor(answers: Partial<WizardAnswers>): TrackCatalogEntry | null {
  if (!answers.area || answers.area === UNDECIDED_AREA) return null;
  const tracks = publishedTracks(answers.area);
  return tracks.find((track) => track.technology === answers.technology) ?? tracks[0] ?? null;
}

/**
 * Só as habilidades que marcam algum tópico da trilha: quem escolheu Java não
 * vê React nem Node.js. Sem área, valem as das trilhas padrão de cada área.
 */
function skillsFor(
  options: ReadonlyArray<StepOption<KnownSkill>>,
  answers: Partial<WizardAnswers>,
): ReadonlyArray<StepOption<KnownSkill>> {
  const track = trackFor(answers);
  const tracks = track ? [track] : TARGET_AREAS.map((area) => publishedTracks(area)[0]);
  const skills = new Set<KnownSkill>(tracks.flatMap((entry) => entry?.skills ?? []));
  return options.filter((option) => skills.has(option.value));
}

/** As habilidades que a pergunta mostra para ESTA pessoa. */
export function visibleSkills(answers: Partial<WizardAnswers>): ReadonlyArray<KnownSkill> {
  return skillsFor(WIZARD_SKILL_OPTIONS, answers).map((option) => option.value);
}

export const WIZARD_STEPS = [
  single<"goal">({
    field: "goal",
    title: "Qual é o seu objetivo?",
    subtitle: "Isso ajuda a calibrar o foco do seu roadmap.",
    options: [
      {
        value: "mercado" satisfies LearningGoal,
        label: "Entrar no mercado",
        hint: "Conseguir uma vaga como desenvolvedor(a).",
      },
      {
        value: "startup" satisfies LearningGoal,
        label: "Construir meu produto",
        hint: "Tirar uma ideia do papel por conta própria.",
      },
    ],
  }),
  single<"area">({
    field: "area",
    title: "Já sabe qual área quer seguir?",
    subtitle: "Se ainda não sabe, tudo bem: a gente descobre com você.",
    options: [
      {
        value: "frontend" satisfies WizardArea,
        label: "Frontend",
        hint: "O que as pessoas veem e usam: páginas e interfaces.",
      },
      {
        value: "backend" satisfies WizardArea,
        label: "Backend",
        hint: "O que roda por trás: regras, dados e APIs.",
      },
      {
        value: "fullstack" satisfies WizardArea,
        label: "Fullstack",
        hint: "As duas pontas, para construir o produto inteiro.",
      },
      {
        value: "devops" satisfies WizardArea,
        label: "DevOps",
        hint: "Servidores, automação e colocar sistemas no ar.",
      },
      {
        value: UNDECIDED_AREA satisfies WizardArea,
        label: "Ainda não sei",
        hint: "Uma pergunta a mais e a gente indica a trilha.",
      },
    ],
  }),
  single<"technology">({
    field: "technology",
    title: "Qual tecnologia você quer aprender?",
    subtitle: "Todas levam à mesma área. Se ainda não sabe, a gente escolhe por você.",
    note: "Só aparece quando a área tem mais de uma opção.",
    when: (answers) =>
      answers.area !== undefined &&
      answers.area !== UNDECIDED_AREA &&
      hasTechnologyChoice(answers.area),
    options: technologyOptions(TARGET_AREAS.filter((area) => hasTechnologyChoice(area))),
    optionsFor: (answers) =>
      answers.area && answers.area !== UNDECIDED_AREA ? technologyOptions([answers.area]) : [],
  }),
  single<"affinity">({
    field: "affinity",
    title: "Com o que você mais se identifica?",
    subtitle: "Não existe resposta errada, é só a sua preferência.",
    note: "Só para quem ainda não sabe a área.",
    when: (answers) => answers.area === UNDECIDED_AREA,
    options: [
      {
        value: "visual" satisfies Affinity,
        label: "Interface e visual",
        hint: "Layouts, design e a experiência que o usuário vê.",
      },
      {
        value: "logica" satisfies Affinity,
        label: "Lógica e dados",
        hint: "Regras de negócio, algoritmos e o que roda por trás.",
      },
      {
        value: "infra" satisfies Affinity,
        label: "Infraestrutura",
        hint: "Servidores, redes e automatizar o que é repetitivo.",
      },
    ],
  }),
  {
    kind: "multi",
    field: "knownSkills",
    title: "O que você já sabe?",
    subtitle:
      "Marque o que você já domina. Esses tópicos já entram concluídos no seu roadmap.",
    none: {
      label: "Estou começando do zero",
      hint: "Sem problema: a trilha parte do básico.",
    },
    options: WIZARD_SKILL_OPTIONS,
    optionsFor: (answers) => skillsFor(WIZARD_SKILL_OPTIONS, answers),
  } satisfies MultiStepConfig,
  single<"weeklyTime">({
    field: "weeklyTime",
    title: "Quanto tempo você tem por semana?",
    subtitle: "Com menos tempo o roadmap fica mais enxuto, só com o essencial.",
    options: [
      { value: "5h" satisfies WeeklyTime, label: "Cerca de 5h", hint: "Ritmo leve, encaixando nos intervalos." },
      { value: "15h" satisfies WeeklyTime, label: "Cerca de 15h", hint: "Ritmo consistente durante a semana." },
      { value: "30h+" satisfies WeeklyTime, label: "30h ou mais", hint: "Dedicação intensiva, quase tempo integral." },
    ],
  }),
  single<"learningStyle">({
    field: "learningStyle",
    title: "Como você aprende melhor?",
    subtitle: "Vamos priorizar recursos no formato que mais te ajuda.",
    options: [
      {
        value: "pratico" satisfies LearningStyle,
        label: "Mão na massa",
        hint: "Aprendo construindo projetos e praticando.",
      },
      {
        value: "teorico" satisfies LearningStyle,
        label: "Teórico",
        hint: "Prefiro entender os fundamentos e ler a documentação.",
      },
      {
        value: "audiovisual" satisfies LearningStyle,
        label: "Audiovisual",
        hint: "Absorvo melhor com vídeo-aulas e demonstrações.",
      },
    ],
  }),
] as const satisfies ReadonlyArray<WizardStepConfig>;

/** As opções de uma pergunta para ESTA pessoa. */
export function stepOptions(
  step: WizardStepConfig,
  answers: Partial<WizardAnswers>,
): WizardStepConfig["options"] {
  return step.optionsFor ? step.optionsFor(answers) : step.options;
}

/**
 * Perguntas que a landing mostra: as que alguém pode receber hoje. A de
 * tecnologia some enquanto nenhuma área tiver mais de uma trilha publicada.
 */
export const LANDING_STEPS: ReadonlyArray<WizardStepConfig> = WIZARD_STEPS.filter(
  (step: WizardStepConfig) =>
    step.field !== "technology" || TARGET_AREAS.some((area) => hasTechnologyChoice(area)),
);

/**
 * As perguntas que ESTA pessoa vai responder, dadas as respostas até aqui. A
 * landing passa `LANDING_STEPS`.
 */
export function visibleSteps(
  answers: Partial<WizardAnswers>,
  steps: ReadonlyArray<WizardStepConfig> = WIZARD_STEPS,
): ReadonlyArray<WizardStepConfig> {
  return steps.filter((step) => !step.when || step.when(answers));
}

/** Rótulo da opção de um campo de escolha única ("Entrar no mercado"…). */
export function optionLabel<K extends SingleField>(
  field: K,
  value: WizardAnswers[K],
): string {
  const step = WIZARD_STEPS.find(
    (candidate: WizardStepConfig) => candidate.field === field,
  );
  return step?.options.find((option) => option.value === value)?.label ?? "";
}
