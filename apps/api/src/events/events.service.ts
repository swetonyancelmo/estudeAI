import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type {
  ProductEventName,
  ProductMetricsDto,
  RateDto,
} from '@estudeai/shared-types';

/** Os "dias" do produto são os de quem usa: Brasil. */
const TZ = 'America/Sao_Paulo';

export function localDay(date: Date, timeZone = TZ): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function rate(count: number, base: number): RateDto {
  return {
    count,
    base,
    percent: base === 0 ? null : Math.round((count / base) * 1000) / 10,
  };
}

export interface TrackOptions {
  userId?: string | null;
  roadmapId?: string | null;
  /** Com chave, o mesmo (evento, chave) é gravado uma vez só. */
  dedupeKey?: string;
}

const METRICS_SQL = `
  WITH signups AS (
    SELECT user_id, (occurred_at AT TIME ZONE '${TZ}')::date AS d
      FROM product_events WHERE name = 'signup'
  ),
  active AS (
    SELECT DISTINCT user_id, (occurred_at AT TIME ZONE '${TZ}')::date AS d
      FROM product_events WHERE name = 'active_day'
  ),
  did AS (
    SELECT name, user_id FROM product_events
     WHERE name IN ('roadmap_created', 'first_topic_completed', 'roadmap_published')
     GROUP BY name, user_id
  ),
  today AS (SELECT (now() AT TIME ZONE '${TZ}')::date AS d)
  SELECT
    (SELECT min(occurred_at) FROM product_events) AS since,
    (SELECT count(*) FROM signups)::int AS signups,
    (SELECT count(*) FROM signups s JOIN did ON did.user_id = s.user_id AND did.name = 'roadmap_created')::int AS created,
    (SELECT count(*) FROM signups s JOIN did ON did.user_id = s.user_id AND did.name = 'first_topic_completed')::int AS first_topic,
    (SELECT count(*) FROM signups, today WHERE signups.d <= today.d - 2)::int AS day2_base,
    (SELECT count(*) FROM signups s, today
      WHERE s.d <= today.d - 2
        AND EXISTS (SELECT 1 FROM active a WHERE a.user_id = s.user_id AND a.d = s.d + 1))::int AS day2,
    (SELECT count(*) FROM signups, today WHERE signups.d <= today.d - 14)::int AS week2_base,
    (SELECT count(*) FROM signups s, today
      WHERE s.d <= today.d - 14
        AND EXISTS (SELECT 1 FROM active a WHERE a.user_id = s.user_id AND a.d BETWEEN s.d + 7 AND s.d + 13))::int AS week2,
    (SELECT count(*) FROM did WHERE name = 'roadmap_created')::int AS creators,
    (SELECT count(*) FROM did p WHERE p.name = 'roadmap_published'
        AND EXISTS (SELECT 1 FROM did c WHERE c.name = 'roadmap_created' AND c.user_id = p.user_id))::int AS publishers,
    (SELECT count(*) FROM product_events WHERE name = 'share_opened')::int AS opens,
    (SELECT count(*) FROM product_events WHERE name = 'share_opened' AND occurred_at > now() - interval '30 days')::int AS opens_30d`;

interface MetricsRow {
  since: Date | null;
  signups: number;
  created: number;
  first_topic: number;
  day2_base: number;
  day2: number;
  week2_base: number;
  week2: number;
  creators: number;
  publishers: number;
  opens: number;
  opens_30d: number;
}

export function toMetrics(row: MetricsRow): ProductMetricsDto {
  return {
    since: row.since ? new Date(row.since).toISOString() : null,
    signups: row.signups,
    createdRoadmap: rate(row.created, row.signups),
    firstTopicCompleted: rate(row.first_topic, row.signups),
    returnedDay2: rate(row.day2, row.day2_base),
    returnedWeek2: rate(row.week2, row.week2_base),
    publishedRoadmap: rate(row.publishers, row.creators),
    shareOpens: { total: row.opens, last30Days: row.opens_30d },
  };
}

/**
 * C4 — eventos de produto numa tabela própria. `track` nunca derruba o fluxo
 * que o chamou: medir é secundário a cadastrar, estudar ou publicar.
 */
@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async track(
    name: ProductEventName,
    options: TrackOptions = {},
  ): Promise<void> {
    try {
      await this.dataSource.query(
        `INSERT INTO product_events (name, user_id, roadmap_id, dedupe_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (name, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING`,
        [
          name,
          options.userId ?? null,
          options.roadmapId ?? null,
          options.dedupeKey ?? null,
        ],
      );
    } catch (error) {
      this.logger.warn(`Evento ${name} não registrado: ${String(error)}`);
    }
  }

  /** Um `active_day` por pessoa por dia (base do retorno no dia 2 / semana 2). */
  activeDay(userId: string, now = new Date()): Promise<void> {
    return this.track('active_day', {
      userId,
      dedupeKey: `${userId}:${localDay(now)}`,
    });
  }

  async metrics(): Promise<ProductMetricsDto> {
    const [row] = (await this.dataSource.query(METRICS_SQL)) as MetricsRow[];
    return toMetrics(row);
  }
}
