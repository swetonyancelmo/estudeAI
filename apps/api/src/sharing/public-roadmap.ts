import { randomBytes } from 'node:crypto';
import {
  countSteps,
  stepProgress,
  type PublicRoadmapDto,
  type PublicTopicDto,
  type TargetArea,
} from '@estudeai/shared-types';

/**
 * Forma MÍNIMA que a página pública precisa ler. Montada campo a campo de
 * propósito: nada do roadmap do usuário passa adiante por espalhamento, então
 * um campo novo na entidade (uma anotação, um dado da conta) nunca vaza por
 * acidente para a página pública.
 */
export interface PublicSource {
  shareSlug: string;
  targetArea: TargetArea;
  shareProgress: boolean;
  publishedAt: Date;
  modules: {
    title: string;
    description: string;
    order: number;
    topics: {
      kind?: 'topic' | 'project';
      title: string;
      description: string | null;
      order: number;
      isCompleted: boolean;
      estimatedHours: number | null;
      resources?: {
        title: string;
        url: string;
        type: PublicTopicDto['resources'][number]['type'];
        source: PublicTopicDto['resources'][number]['source'];
        order?: number;
      }[];
    }[];
  }[];
}

/** Título da trilha quando o roadmap não tem trilha curada vinculada. */
export const AREA_TITLES = {
  frontend: 'Desenvolvimento Frontend',
  backend: 'Desenvolvimento Backend',
  fullstack: 'Desenvolvimento Fullstack',
  devops: 'DevOps e Cloud',
} as const;

export function toPublicRoadmap(
  source: PublicSource,
  trackTitle: string,
  trackLabel: string,
  brokenUrls: Set<string> = new Set(),
): PublicRoadmapDto {
  const modules = [...source.modules].sort((a, b) => a.order - b.order);
  const topics = modules.flatMap((module) => module.topics);
  const steps = countSteps(topics);
  return {
    slug: source.shareSlug,
    targetArea: source.targetArea,
    trackTitle,
    trackLabel,
    publishedAt: source.publishedAt.toISOString(),
    totalHours: topics.reduce(
      (sum, topic) => sum + (topic.estimatedHours ?? 0),
      0,
    ),
    progress: source.shareProgress
      ? stepProgress(steps.completed, steps.total)
      : null,
    modules: modules.map((module) => ({
      title: module.title,
      description: module.description,
      topics: [...module.topics]
        .sort((a, b) => a.order - b.order)
        .map((topic) => ({
          kind: topic.kind ?? 'topic',
          title: topic.title,
          ...(topic.kind === 'project' && topic.description
            ? { description: topic.description }
            : {}),
          ...(topic.estimatedHours != null
            ? { estimatedHours: topic.estimatedHours }
            : {}),
          ...(source.shareProgress ? { isCompleted: topic.isCompleted } : {}),
          resources: [...(topic.resources ?? [])]
            .filter((resource) => !brokenUrls.has(resource.url))
            .sort(
              (a, b) =>
                (a.order ?? 0) - (b.order ?? 0) ||
                a.title.localeCompare(b.title),
            )
            .map((resource) => ({
              title: resource.title,
              url: resource.url,
              type: resource.type,
              source: resource.source,
            })),
        })),
    })),
  };
}

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/**
 * Slug do link público: a área (legível, ajuda na busca) + 16 caracteres
 * aleatórios em base62 (~95 bits). Não deriva de id nem de data: não dá para
 * adivinhar o link de outra pessoa.
 */
export function newShareSlug(
  area: TargetArea,
  bytes: Buffer = randomBytes(16),
): string {
  let token = '';
  for (let i = 0; i < 16; i++) token += BASE62[bytes[i] % 62];
  return `${area}-${token}`;
}

/** Formato aceito na rota pública (rejeita lixo antes de ir ao banco). */
export const SHARE_SLUG_PATTERN =
  /^(frontend|backend|fullstack|devops)-[0-9A-Za-z]{16}$/;
