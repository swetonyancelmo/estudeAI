import { randomInt } from 'node:crypto';
import {
  ACHIEVEMENT_CODE_PATTERN,
  stepPercent,
  type AchievementKind,
} from '@estudeai/shared-types';

/** Sem 0/O/1/I/L: dá para ditar e digitar o código sem confusão. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** XXXXX-XXXXX: 31^10 ≈ 8·10^14 combinações, não dá para adivinhar. */
export function newVerificationCode(): string {
  const pick = () => ALPHABET[randomInt(ALPHABET.length)];
  const part = () => Array.from({ length: 5 }, pick).join('');
  return `${part()}-${part()}`;
}

/** Aceita minúsculas e espaços (código digitado à mão). */
export function normalizeCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return ACHIEVEMENT_CODE_PATTERN.test(code) ? code : null;
}

interface TopicLike {
  id: string;
  isCompleted: boolean;
  kind?: 'topic' | 'project';
}
interface ModuleLike {
  id: string;
  title: string;
  order: number;
  topics: TopicLike[];
}

export interface ReachedAchievement {
  kind: AchievementKind;
  dedupeKey: string;
  stationTitle: string | null;
  stationNumber: number | null;
  stationsTotal: number;
  percent: number;
}

/**
 * O que concluir `topicId` fecha, olhando o roadmap DEPOIS do toggle.
 * Estação concluída = todas as etapas dela feitas, checkpoint incluído; rota
 * concluída = todas as etapas de todas as estações. A chave de deduplicação
 * faz desmarcar e marcar de novo reaproveitar a conquista que já existe.
 */
export function achievementsReached(
  roadmapId: string,
  modules: ModuleLike[],
  topicId: string,
): ReachedAchievement[] {
  const ordered = [...modules].sort((a, b) => a.order - b.order);
  const index = ordered.findIndex((m) =>
    m.topics.some((t) => t.id === topicId),
  );
  if (index < 0) return [];
  const module = ordered[index];
  const topic = module.topics.find((t) => t.id === topicId)!;
  if (!topic.isCompleted) return [];

  const all = ordered.flatMap((m) => m.topics);
  const percent = stepPercent(
    all.filter((t) => t.isCompleted).length,
    all.length,
  );
  const base = { stationsTotal: ordered.length, percent };
  const reached: ReachedAchievement[] = [];

  if (module.topics.length > 0 && module.topics.every((t) => t.isCompleted)) {
    reached.push({
      ...base,
      kind: 'station',
      dedupeKey: `${roadmapId}:station:${module.id}`,
      stationTitle: module.title,
      stationNumber: index + 1,
    });
  }
  if (all.length > 0 && all.every((t) => t.isCompleted)) {
    reached.push({
      ...base,
      kind: 'roadmap',
      dedupeKey: `${roadmapId}:roadmap`,
      stationTitle: null,
      stationNumber: null,
    });
  }
  return reached;
}

/** Nome público: espaços colapsados, vazio vira nulo (= não mostrar). */
export function cleanPublicName(raw: string | null | undefined): string | null {
  const name = (raw ?? '').replace(/\s+/g, ' ').trim();
  return name.length > 0 ? name : null;
}
