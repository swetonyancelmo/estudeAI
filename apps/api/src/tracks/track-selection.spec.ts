import {
  TARGET_AREAS,
  TRACK_CATALOG,
  publishedTracks,
  hasTechnologyChoice,
  trackLabel,
  type Affinity,
  type LearningGoal,
  type TargetArea,
  type TrackCatalogEntry,
} from '@estudeai/shared-types';
import { chooseTrack } from './track-selection';

describe('chooseTrack', () => {
  it.each<[TargetArea]>([['frontend'], ['backend'], ['fullstack'], ['devops']])(
    'quem escolheu %s fica com ela, seja qual for o resto',
    (area) => {
      const track = chooseTrack({ area, goal: 'startup', affinity: 'infra' });
      expect([track.area, track.slug]).toEqual([area, area]);
    },
  );

  // A tabela inteira de docs/TRILHAS.md §4.
  it.each<[Affinity, LearningGoal, TargetArea]>([
    ['visual', 'mercado', 'frontend'],
    ['visual', 'startup', 'fullstack'],
    ['logica', 'mercado', 'backend'],
    ['logica', 'startup', 'fullstack'],
    ['infra', 'mercado', 'devops'],
    ['infra', 'startup', 'devops'],
  ])('"não sei" + %s + %s → %s', (affinity, goal, expected) => {
    expect(chooseTrack({ area: 'nao-sei', affinity, goal }).slug).toBe(
      expected,
    );
  });
});

describe('área com mais de uma tecnologia', () => {
  const java: TrackCatalogEntry = {
    slug: 'backend-java',
    area: 'backend',
    technology: 'java',
    label: 'Backend com Java',
    hint: null,
    published: true,
    skills: ['java'],
  };
  // Uma cópia da trilha Java, com outro rótulo, no lugar da real: o teste não
  // depende do texto do catálogo.
  const others = TRACK_CATALOG.filter((track) => track.slug !== java.slug);
  const catalog = [...others, java];
  const slugFor = (
    answers: Partial<Parameters<typeof chooseTrack>[0]>,
    from: readonly TrackCatalogEntry[] = catalog,
  ) => chooseTrack({ goal: 'mercado', area: 'backend', ...answers }, from).slug;

  it('segue a tecnologia escolhida e mantém a área', () => {
    expect(slugFor({ technology: 'java' })).toBe('backend-java');
    expect(slugFor({ technology: 'nodejs' })).toBe('backend');
    expect(slugFor({ technology: 'python' })).toBe('backend-python');
    expect(slugFor({ technology: 'csharp' })).toBe('backend-csharp');
    expect(
      chooseTrack(
        { goal: 'mercado', area: 'backend', technology: 'java' },
        catalog,
      ).area,
    ).toBe('backend');
  });

  it('sem escolha, ou sem área definida, recebe a trilha padrão', () => {
    expect(slugFor({})).toBe('backend');
    expect(slugFor({ technology: 'nao-sei' })).toBe('backend');
    expect(
      slugFor({ area: 'nao-sei', affinity: 'logica', technology: 'java' }),
    ).toBe('backend');
  });

  it('trilha ainda não publicada não é entregue a ninguém', () => {
    const draft = [...others, { ...java, published: false }];

    expect(slugFor({ technology: 'java' }, draft)).toBe('backend');
  });

  it('nomeia a trilha pelo slug e, sem trilha de origem, pela área', () => {
    expect(trackLabel('backend-java', 'backend', catalog)).toBe(
      'Backend com Java',
    );
    expect(trackLabel(null, 'devops', catalog)).toBe('DevOps');
  });

  it('só pergunta a tecnologia quando há mais de uma publicada', () => {
    expect(hasTechnologyChoice('backend', catalog)).toBe(true);
    expect(hasTechnologyChoice('backend')).toBe(true);
    // Só o Node.js publicado no Backend: não há o que perguntar.
    expect(
      hasTechnologyChoice('backend', [
        ...others.map((track) =>
          track.slug === 'backend-python' || track.slug === 'backend-csharp'
            ? { ...track, published: false }
            : track,
        ),
        { ...java, published: false },
      ]),
    ).toBe(false);
    expect(hasTechnologyChoice('frontend')).toBe(true);
    expect(
      hasTechnologyChoice(
        'frontend',
        TRACK_CATALOG.map((track) =>
          track.slug === 'frontend-angular'
            ? { ...track, published: false }
            : track,
        ),
      ),
    ).toBe(false);
    expect(hasTechnologyChoice('devops')).toBe(false);
  });
});

describe('TRACK_CATALOG', () => {
  it('toda área tem uma trilha publicada, e os slugs não se repetem', () => {
    for (const area of TARGET_AREAS) {
      expect(publishedTracks(area).length).toBeGreaterThan(0);
    }
    const slugs = TRACK_CATALOG.map((track) => track.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});
