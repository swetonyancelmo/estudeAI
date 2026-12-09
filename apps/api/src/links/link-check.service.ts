import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import type { LinkReportDto, LinkReportItemDto } from '@estudeai/shared-types';
import { LinkCheck } from './link-check.entity';
import {
  checkLink,
  linkKind,
  mapWithConcurrency,
  type FetchLike,
  type LinkVerdict,
} from './link-checker';

/** Chave do advisory lock: duas rodadas (cron + CLI) nunca correm juntas. */
const LOCK_KEY = 'estudeai:link-check';
const CONCURRENCY = 6;

/**
 * Todas as URLs de material que alguém pode ver: as cópias nos roadmaps
 * (`topic_resources`) e o catálogo das trilhas (docs e vídeos curados, mais os
 * recursos buscados em segundo plano).
 */
const ALL_URLS_SQL = `
  SELECT url FROM topic_resources
  UNION SELECT d->>'url' FROM track_topics CROSS JOIN LATERAL jsonb_array_elements(docs) d
  UNION SELECT v->>'url' FROM track_topics CROSS JOIN LATERAL jsonb_array_elements(videos) v
  UNION SELECT url FROM track_topic_resources
`;

/** Onde cada URL aparece nas trilhas (para o relatório). */
const USAGE_SQL = `
  WITH uses AS (
    SELECT tt.id AS topic_id, d->>'url' AS url FROM track_topics tt CROSS JOIN LATERAL jsonb_array_elements(tt.docs) d
    UNION SELECT tt.id, v->>'url' FROM track_topics tt CROSS JOIN LATERAL jsonb_array_elements(tt.videos) v
    UNION SELECT track_topic_id, url FROM track_topic_resources
  )
  SELECT u.url, t.slug AS track, tt.title AS topic
  FROM uses u
  JOIN track_topics tt ON tt.id = u.topic_id
  JOIN tracks t ON t.id = tt.track_id
  WHERE u.url = ANY($1)
`;

/**
 * Saúde dos links de cada trilha (B.3): só o catálogo curado, que é o que
 * decide publicar ou não a trilha. "Sem revisão" = nunca checado ou sem
 * resposta conclusiva.
 */
const BY_TRACK_SQL = `
  WITH uses AS (
    SELECT tt.track_id, d->>'url' AS url FROM track_topics tt CROSS JOIN LATERAL jsonb_array_elements(tt.docs) d
    UNION SELECT tt.track_id, v->>'url' FROM track_topics tt CROSS JOIN LATERAL jsonb_array_elements(tt.videos) v
    UNION SELECT tt.track_id, r.url FROM track_topic_resources r JOIN track_topics tt ON tt.id = r.track_topic_id
  )
  SELECT t.slug, t.title,
         count(*)::int AS total,
         count(*) FILTER (WHERE c.status = 'ok')::int AS ok,
         count(*) FILTER (WHERE c.status = 'broken')::int AS broken,
         count(*) FILTER (WHERE c.status = 'unknown')::int AS unknown,
         count(*) FILTER (WHERE c.url IS NULL)::int AS unchecked
  FROM uses u
  JOIN tracks t ON t.id = u.track_id
  LEFT JOIN link_checks c ON c.url = u.url
  GROUP BY t.slug, t.title
  ORDER BY t.slug
`;

export interface LinkCheckRunResult {
  skipped: boolean;
  checked: number;
  ok: number;
  broken: number;
  unknown: number;
}

@Injectable()
export class LinkCheckService {
  private readonly logger = new Logger(LinkCheckService.name);

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(LinkCheck)
    private readonly checks: Repository<LinkCheck>,
  ) {}

  /** Testa todas as URLs e guarda o resultado. Sem rodada concorrente. */
  async runAll(fetchImpl?: FetchLike): Promise<LinkCheckRunResult> {
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    try {
      const [{ locked }] = (await runner.query(
        'SELECT pg_try_advisory_lock(hashtext($1)) AS locked',
        [LOCK_KEY],
      )) as { locked: boolean }[];
      if (!locked) {
        return { skipped: true, checked: 0, ok: 0, broken: 0, unknown: 0 };
      }
      try {
        const rows = (await runner.query(ALL_URLS_SQL)) as { url: string }[];
        const urls = rows.map((row) => row.url).filter(Boolean);
        const verdicts = await mapWithConcurrency(urls, CONCURRENCY, (url) =>
          checkLink(url, fetchImpl),
        );
        await this.save(urls, verdicts);
        const result = {
          skipped: false,
          checked: urls.length,
          ok: 0,
          broken: 0,
          unknown: 0,
        };
        for (const verdict of verdicts) result[verdict.status] += 1;
        this.logger.log(
          `Links: ${result.checked} verificados, ${result.broken} quebrados, ${result.unknown} sem confirmação.`,
        );
        return result;
      } finally {
        await runner.query('SELECT pg_advisory_unlock(hashtext($1))', [
          LOCK_KEY,
        ]);
      }
    } finally {
      await runner.release();
    }
  }

  /**
   * Grava os vereditos. Um link já confirmado como quebrado não "volta" por
   * uma checagem inconclusiva (rede, 5xx); só uma resposta ok o reabilita.
   */
  private async save(urls: string[], verdicts: LinkVerdict[]): Promise<void> {
    const previous = new Map(
      (await this.checks.findBy({ url: In(urls) })).map((row) => [
        row.url,
        row,
      ]),
    );
    const now = new Date();
    const rows = urls.map((url, index) => {
      const verdict = verdicts[index];
      const before = previous.get(url);
      const keepBroken =
        verdict.status === 'unknown' && before?.status === 'broken';
      const status = keepBroken ? 'broken' : verdict.status;
      return this.checks.create({
        url,
        kind: linkKind(url),
        status,
        httpStatus: verdict.httpStatus,
        reason: keepBroken ? before.reason : verdict.reason,
        failures:
          verdict.status === 'unknown' ? (before?.failures ?? 0) + 1 : 0,
        firstBrokenAt:
          status === 'broken' ? (before?.firstBrokenAt ?? now) : null,
        checkedAt: now,
      });
    });
    for (let i = 0; i < rows.length; i += 500) {
      await this.checks.save(rows.slice(i, i + 500));
    }
  }

  /** URLs confirmadas como quebradas: somem dos roadmaps (o dado fica). */
  async brokenUrls(urls: string[]): Promise<Set<string>> {
    if (urls.length === 0) return new Set();
    const rows = await this.checks.find({
      select: { url: true },
      where: { url: In(urls), status: 'broken' },
    });
    return new Set(rows.map((row) => row.url));
  }

  /** Relatório para revisão: quebrados e sem confirmação, com onde aparecem. */
  async report(): Promise<LinkReportDto> {
    const [{ total }] = await this.dataSource.query<{ total: string }[]>(
      `SELECT count(*) AS total FROM (${ALL_URLS_SQL}) urls`,
    );
    const flagged = await this.checks.find({
      where: { status: In(['broken', 'unknown']) },
      order: { status: 'ASC', url: 'ASC' },
    });
    const usage = await this.dataSource.query<
      { url: string; track: string; topic: string }[]
    >(USAGE_SQL, [flagged.map((row) => row.url)]);
    const roadmapCounts = await this.dataSource.query<
      { url: string; n: string }[]
    >(
      `SELECT url, count(DISTINCT topic_id) AS n FROM topic_resources WHERE url = ANY($1) GROUP BY url`,
      [flagged.map((row) => row.url)],
    );
    const copies = new Map(
      roadmapCounts.map((row) => [row.url, Number(row.n)]),
    );
    const toItem = (row: LinkCheck): LinkReportItemDto => ({
      url: row.url,
      kind: row.kind,
      status: row.status,
      httpStatus: row.httpStatus,
      reason: row.reason,
      failures: row.failures,
      checkedAt: row.checkedAt.toISOString(),
      usedIn: usage
        .filter((use) => use.url === row.url)
        .map((use) => ({ track: use.track, topic: use.topic })),
      roadmapCopies: copies.get(row.url) ?? 0,
    });
    const last = await this.checks
      .createQueryBuilder('c')
      .select('max(c.checked_at)', 'last')
      .getRawOne<{ last: Date | null }>();
    const counts = await this.dataSource.query<{ status: string; n: string }[]>(
      `SELECT status, count(*) AS n FROM link_checks GROUP BY status`,
    );
    const byTrack =
      await this.dataSource.query<LinkReportDto['byTrack']>(BY_TRACK_SQL);
    const by = (status: string) =>
      Number(counts.find((row) => row.status === status)?.n ?? 0);
    return {
      lastCheckedAt: last?.last ? new Date(last.last).toISOString() : null,
      totals: {
        urls: Number(total),
        ok: by('ok'),
        broken: by('broken'),
        unknown: by('unknown'),
        unchecked: Math.max(
          Number(total) - by('ok') - by('broken') - by('unknown'),
          0,
        ),
      },
      byTrack: byTrack.map((row) => ({
        ...row,
        needsReview: row.broken + row.unknown + row.unchecked,
      })),
      broken: flagged.filter((row) => row.status === 'broken').map(toItem),
      unknown: flagged.filter((row) => row.status === 'unknown').map(toItem),
    };
  }
}
