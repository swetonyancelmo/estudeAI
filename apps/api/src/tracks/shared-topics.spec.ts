import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { readSharedTopics, resolveSharedTopics } from './shared-topics';
import {
  InvalidTrackContentError,
  TRACK_SLUGS,
  loadTrack,
  type TrackTopicContent,
} from './track-content';

const CONTENT_DIR = join(__dirname, 'content');

const git = {
  slug: 'git',
  title: 'Git',
  required: true,
  prerequisites: ['terminal'],
};
const shared = { topics: [git] };
const trackWith = (...topics: unknown[]) => ({
  slug: 'backend',
  modules: [{ slug: 'base', topics }],
});

describe('resolveSharedTopics', () => {
  it('troca a referência pelo tópico, na mesma posição', () => {
    const own = { slug: 'node', title: 'Node' };

    expect(resolveSharedTopics(trackWith(own, { use: 'git' }), shared)).toEqual(
      { track: trackWith(own, git), problems: [] },
    );
  });

  it('a trilha pode trocar prerequisites e required, sem mexer no original', () => {
    const raw = trackWith({ use: 'git', prerequisites: [], required: false });

    expect(resolveSharedTopics(raw, shared).track).toEqual(
      trackWith({ ...git, prerequisites: [], required: false }),
    );
    expect(git).toMatchObject({ prerequisites: ['terminal'], required: true });
  });

  it('recusa referência inexistente e troca de outro campo', () => {
    const { problems } = resolveSharedTopics(
      trackWith({ use: 'svn' }, { use: 'git', title: 'Outro' }),
      shared,
    );

    expect(problems).toEqual([
      expect.stringContaining('"svn": não existe'),
      expect.stringContaining('(veio title)'),
    ]);
  });

  it('recusa tópico compartilhado duplicado', () => {
    expect(
      resolveSharedTopics(trackWith(), { topics: [git, git] }).problems,
    ).toEqual([expect.stringContaining('"git" duplicado')]);
  });
});

describe('loadTrack com tópicos compartilhados', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'trilhas-'));
    cpSync(CONTENT_DIR, directory, { recursive: true });
  });
  afterEach(() => rmSync(directory, { recursive: true }));

  it('corrigir um tópico compartilhado muda o hash só de quem o usa', () => {
    const before = TRACK_SLUGS.map((slug) => loadTrack(slug, directory).hash);
    const file = join(directory, 'shared-topics.json');
    const content = JSON.parse(readFileSync(file, 'utf8')) as {
      topics: TrackTopicContent[];
    };
    content.topics[0].title = 'Título corrigido';
    writeFileSync(file, JSON.stringify(content));

    const changed = TRACK_SLUGS.filter(
      (slug, index) => loadTrack(slug, directory).hash !== before[index],
    );

    expect(changed).toEqual([
      'frontend-angular',
      'backend',
      'backend-java',
      'backend-python',
      'backend-csharp',
    ]);
  });

  it('referência quebrada vira erro de conteúdo da trilha', () => {
    writeFileSync(join(directory, 'shared-topics.json'), '{"topics": []}');

    expect(() => loadTrack('backend', directory)).toThrow(
      InvalidTrackContentError,
    );
  });
});

it('todo tópico compartilhado é usado por alguma trilha', () => {
  const used = new Set(
    TRACK_SLUGS.flatMap((slug) =>
      loadTrack(slug).content.modules.flatMap((module) =>
        module.topics.map((topic) => topic.slug),
      ),
    ),
  );
  const { topics } = readSharedTopics(CONTENT_DIR) as {
    topics: TrackTopicContent[];
  };

  expect(topics.map((t) => t.slug).filter((slug) => !used.has(slug))).toEqual(
    [],
  );
});
