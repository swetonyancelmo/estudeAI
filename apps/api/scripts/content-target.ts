import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  TRACK_SLUGS,
  mountTrack,
  type TrackSlug,
  type TrackTopicContent,
} from '../src/tracks/track-content';
import {
  SHARED_TOPICS_NAME,
  isSharedTopicReference,
  readSharedTopics,
} from '../src/tracks/shared-topics';

/** O que os scripts de curadoria editam: uma trilha ou os tópicos compartilhados. */
export const CONTENT_TARGETS = [...TRACK_SLUGS, SHARED_TOPICS_NAME] as const;
export type ContentTargetName = (typeof CONTENT_TARGETS)[number];

export function isContentTarget(value: unknown): value is ContentTargetName {
  return CONTENT_TARGETS.includes(value as ContentTargetName);
}

export interface ContentTarget {
  file: string;
  /** Título da trilha, para dar contexto à IA. */
  title: string;
  /**
   * Só os tópicos escritos NESTE arquivo: as referências a tópicos
   * compartilhados ficam de fora, porque são editadas no arquivo deles.
   */
  modules: { slug: string; title: string; topics: TrackTopicContent[] }[];
  /** O JSON do arquivo. Os tópicos de `modules` são os mesmos objetos daqui. */
  raw: unknown;
  /** Lança se a edição quebrou alguma trilha (no compartilhado, qualquer uma). */
  validate(): void;
}

interface RawTrack {
  title: string;
  modules: { slug: string; title: string; topics: unknown[] }[];
}

const CONTENT_DIR = join(__dirname, '..', 'src', 'tracks', 'content');

export function openContentTarget(
  name: ContentTargetName,
  directory: string = CONTENT_DIR,
): ContentTarget {
  const read = (slug: string): unknown =>
    JSON.parse(readFileSync(join(directory, `${slug}.json`), 'utf8'));
  const file = join(directory, `${name}.json`);

  if (name === SHARED_TOPICS_NAME) {
    const raw = readSharedTopics(directory) as { topics: TrackTopicContent[] };
    return {
      file,
      title: 'Base comum às trilhas de uma área, sem o framework de cada uma',
      modules: [
        { slug: name, title: 'Tópicos compartilhados', topics: raw.topics },
      ],
      raw,
      validate: () => {
        for (const slug of TRACK_SLUGS) mountTrack(read(slug), raw, slug);
      },
    };
  }

  const raw = read(name) as RawTrack;
  return {
    file,
    title: raw.title,
    modules: raw.modules.map((module) => ({
      slug: module.slug,
      title: module.title,
      topics: module.topics.filter(
        (topic) => !isSharedTopicReference(topic),
      ) as TrackTopicContent[],
    })),
    raw,
    validate: () => {
      mountTrack(raw, readSharedTopics(directory), name satisfies TrackSlug);
    },
  };
}
