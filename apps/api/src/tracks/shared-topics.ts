import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TrackTopicContent } from './track-content';

/**
 * Tópicos compartilhados entre trilhas (`content/shared-topics.json`): o que é
 * igual em qualquer tecnologia da área (Git, HTTP, SQL...) é escrito e revisado
 * uma vez só.
 *
 * No JSON da trilha, um item de `topics` pode ser o tópico completo ou uma
 * referência: `{ "use": "git-fundamentos" }`. A troca acontece na leitura, então
 * validação, sincronização, recorte e progresso só conhecem a trilha montada.
 *
 * O arquivo fica em `content/` (e não numa subpasta) porque o `nest-cli.json`
 * só copia `tracks/content/*.json` para o build.
 */
export const SHARED_TOPICS_NAME = 'shared-topics';

/** O que uma trilha pode trocar ao usar um tópico compartilhado. */
export interface SharedTopicReference {
  use: string;
  prerequisites?: string[];
  required?: boolean;
}

const REFERENCE_FIELDS = ['use', 'prerequisites', 'required'];

export function isSharedTopicReference(
  value: unknown,
): value is SharedTopicReference {
  return typeof value === 'object' && value !== null && 'use' in value;
}

export function readSharedTopics(directory: string): unknown {
  return JSON.parse(
    readFileSync(join(directory, `${SHARED_TOPICS_NAME}.json`), 'utf8'),
  );
}

/**
 * Devolve uma cópia da trilha com as referências trocadas pelos tópicos, e os
 * problemas encontrados. Só cuida das referências: o conteúdo dos tópicos é
 * conferido depois, por `validateTrackContent`, na trilha montada. `raw` ainda
 * não foi validado, então qualquer formato inesperado passa adiante intacto.
 */
export function resolveSharedTopics(
  raw: unknown,
  shared: unknown,
): { track: unknown; problems: string[] } {
  const problems: string[] = [];
  const bySlug = new Map<string, TrackTopicContent>();
  const topics = (shared as { topics?: TrackTopicContent[] } | null)?.topics;
  if (!Array.isArray(topics)) {
    problems.push(`${SHARED_TOPICS_NAME}.json: topics deve ser uma lista`);
  } else {
    for (const topic of topics) {
      if (bySlug.has(topic?.slug)) {
        problems.push(
          `${SHARED_TOPICS_NAME}.json: tópico "${topic.slug}" duplicado`,
        );
      }
      bySlug.set(topic?.slug, topic);
    }
  }

  const resolve = (item: unknown): unknown => {
    if (!isSharedTopicReference(item)) return item;
    const { use, ...overrides } = item;
    const at = `referência "${String(use)}"`;

    const extra = Object.keys(item).filter(
      (field) => !REFERENCE_FIELDS.includes(field),
    );
    if (extra.length > 0) {
      problems.push(
        `${at}: só pode trocar prerequisites e required (veio ${extra.join(', ')})`,
      );
    }
    const topic = bySlug.get(use);
    if (!topic) {
      problems.push(`${at}: não existe em ${SHARED_TOPICS_NAME}.json`);
      return item;
    }
    return { ...topic, ...overrides };
  };

  const track = raw as { modules?: unknown } | null;
  if (!Array.isArray(track?.modules)) return { track: raw, problems };
  const modules = (track.modules as ({ topics?: unknown } | null)[]).map(
    (module) =>
      Array.isArray(module?.topics)
        ? { ...module, topics: (module.topics as unknown[]).map(resolve) }
        : module,
  );
  return { track: { ...track, modules }, problems };
}
