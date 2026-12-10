import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import {
  WEEKLY_HOURS,
  type TargetArea,
  type WeeklyTime,
} from '@estudeai/shared-types';
import { Mailer } from './mailer';
import {
  inactivityEmail,
  weeklySummaryEmail,
  type EmailContent,
  type EmailLinks,
  type NextStop,
} from './email-templates';
import { planReminders, shiftDay, type PlannedReminder } from './reminder-plan';
import { NotificationSettingsService } from './notification-settings.service';

const LOCK_KEY = 'estudeai:reminders';

const AREA_LABELS: Record<TargetArea, string> = {
  frontend: 'Frontend',
  backend: 'Backend',
  fullstack: 'Fullstack',
  devops: 'DevOps',
};

/** Quem tem algum lembrete ligado, com o último dia ativo no fuso da pessoa. */
const CANDIDATES_SQL = `
  SELECT p.user_id AS "userId", u.email, p.inactivity_enabled AS "inactivityEnabled",
         p.inactivity_days AS "inactivityDays", p.weekly_summary_enabled AS "weeklySummaryEnabled",
         p.send_hour AS "sendHour", p.timezone, p.unsubscribe_token AS "unsubscribeToken",
         to_char(u.created_at AT TIME ZONE p.timezone, 'YYYY-MM-DD') AS "signupDay",
         to_char(GREATEST(
           (SELECT max(s.day) FROM study_days s WHERE s.user_id = p.user_id AND s.minutes > 0),
           (SELECT max((t.completed_at AT TIME ZONE p.timezone)::date)
              FROM roadmap_topics t
              JOIN roadmap_modules m ON m.id = t.module_id
              JOIN roadmaps r ON r.id = m.roadmap_id
             WHERE r.user_id = p.user_id)
         ), 'YYYY-MM-DD') AS "lastActiveDay"
  FROM notification_preferences p
  JOIN users u ON u.id = p.user_id
  WHERE p.channel = 'email' AND (p.inactivity_enabled OR p.weekly_summary_enabled)
    AND u.email_verified_at IS NOT NULL
`;

/**
 * Reserva o envio ANTES de mandar (idempotência). Só uma rodada consegue a
 * linha: outra que chegue junto, ou depois, encontra o conflito e pula. Um
 * envio que FALHOU pode ser tentado de novo, até 3 vezes.
 */
const CLAIM_SQL = `
  INSERT INTO email_deliveries (user_id, kind, period_key, status)
  VALUES ($1, $2, $3, 'sending')
  ON CONFLICT (user_id, kind, period_key) DO UPDATE
    SET status = 'sending', attempts = email_deliveries.attempts + 1, error = NULL
    WHERE email_deliveries.status = 'failed' AND email_deliveries.attempts < 3
  RETURNING id
`;

interface Candidate {
  userId: string;
  email: string;
  inactivityEnabled: boolean;
  inactivityDays: number;
  weeklySummaryEnabled: boolean;
  sendHour: number;
  timezone: string;
  unsubscribeToken: string;
  signupDay: string;
  lastActiveDay: string | null;
}

export interface ReminderRunResult {
  skipped: boolean;
  candidates: number;
  sent: number;
  duplicates: number;
  failed: number;
}

interface RoadmapContextRow {
  id: string;
  targetArea: TargetArea;
  weeklyTime: WeeklyTime | null;
  topicId: string | null;
  topicTitle: string | null;
}

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly mailer: Mailer,
    private readonly settings: NotificationSettingsService,
  ) {}

  /** Rodada do cron (de hora em hora). */
  async runDue(now = new Date()): Promise<ReminderRunResult> {
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    try {
      const [{ locked }] = (await runner.query(
        'SELECT pg_try_advisory_lock(hashtext($1)) AS locked',
        [LOCK_KEY],
      )) as { locked: boolean }[];
      if (!locked)
        return {
          skipped: true,
          candidates: 0,
          sent: 0,
          duplicates: 0,
          failed: 0,
        };
      try {
        const candidates = (await runner.query(CANDIDATES_SQL)) as Candidate[];
        const result: ReminderRunResult = {
          skipped: false,
          candidates: candidates.length,
          sent: 0,
          duplicates: 0,
          failed: 0,
        };
        for (const candidate of candidates) {
          for (const plan of planReminders(candidate, now)) {
            const outcome = await this.deliver(candidate, plan);
            result[outcome] += 1;
          }
        }
        this.logger.log(
          `Lembretes: ${result.sent} enviados, ${result.duplicates} já enviados, ${result.failed} falhas.`,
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

  /** E-mail de teste pedido pela própria pessoa nas configurações. */
  async sendTest(userId: string): Promise<void> {
    const prefs = await this.settings.ensure(userId);
    const [user] = await this.dataSource.query<
      { email: string; verified: boolean }[]
    >(
      'SELECT email, email_verified_at IS NOT NULL AS verified FROM users WHERE id = $1',
      [userId],
    );
    // V2 — só e-mail confirmado recebe: senão a conta vira canhão de spam.
    if (!user?.verified) {
      throw new ForbiddenException(
        'Confirme seu e-mail na tela da conta para receber lembretes.',
      );
    }
    const context = await this.contextOf(userId, prefs.unsubscribeToken);
    const content = inactivityEmail({
      daysInactive: prefs.inactivityDays,
      inactivityDays: prefs.inactivityDays,
      next: context.next,
      links: context.links,
    });
    await this.dataSource.query(
      `INSERT INTO email_deliveries (user_id, kind, period_key, status, sent_at) VALUES ($1, 'test', $2, 'sent', now())`,
      [userId, `test-${Date.now()}`],
    );
    await this.mailer.send({
      to: user.email,
      ...content,
      subject: `[Teste] ${content.subject}`,
      headers: this.unsubscribeHeaders(prefs.unsubscribeToken),
    });
  }

  private async deliver(
    candidate: Candidate,
    plan: PlannedReminder,
  ): Promise<'sent' | 'duplicates' | 'failed'> {
    const claimed = await this.dataSource.query<unknown[]>(CLAIM_SQL, [
      candidate.userId,
      plan.kind,
      plan.periodKey,
    ]);
    // TypeORM devolve [linhas, contagem] para INSERT … RETURNING no Postgres.
    const rows = Array.isArray(claimed[0])
      ? (claimed[0] as { id: string }[])
      : (claimed as { id: string }[]);
    if (rows.length === 0) return 'duplicates';
    const deliveryId = rows[0].id;
    try {
      const content = await this.render(candidate, plan);
      const { id } = await this.mailer.send({
        to: candidate.email,
        ...content,
        headers: this.unsubscribeHeaders(candidate.unsubscribeToken),
        idempotencyKey: `${candidate.userId}:${plan.kind}:${plan.periodKey}`,
      });
      await this.dataSource.query(
        `UPDATE email_deliveries SET status = 'sent', provider_id = $2, sent_at = now() WHERE id = $1`,
        [deliveryId, id],
      );
      return 'sent';
    } catch (error) {
      await this.dataSource.query(
        `UPDATE email_deliveries SET status = 'failed', error = $2 WHERE id = $1`,
        [deliveryId, String(error).slice(0, 500)],
      );
      this.logger.warn(
        `Lembrete ${plan.kind} falhou: ${String(error).slice(0, 200)}`,
      );
      return 'failed';
    }
  }

  private async render(
    candidate: Candidate,
    plan: PlannedReminder,
  ): Promise<EmailContent> {
    const context = await this.contextOf(
      candidate.userId,
      candidate.unsubscribeToken,
    );
    if (plan.kind === 'inactivity') {
      return inactivityEmail({
        daysInactive: plan.daysInactive ?? candidate.inactivityDays,
        inactivityDays: candidate.inactivityDays,
        next: context.next,
        links: context.links,
      });
    }
    const weekStart = plan.weekStart!;
    const weekEnd = shiftDay(weekStart, 6);
    const [{ minutes }] = await this.dataSource.query<{ minutes: number }[]>(
      `SELECT COALESCE(sum(minutes), 0)::int AS minutes FROM study_days WHERE user_id = $1 AND day BETWEEN $2 AND $3`,
      [candidate.userId, weekStart, weekEnd],
    );
    const [{ steps }] = await this.dataSource.query<{ steps: number }[]>(
      `SELECT count(*)::int AS steps FROM roadmap_topics t
         JOIN roadmap_modules m ON m.id = t.module_id JOIN roadmaps r ON r.id = m.roadmap_id
        WHERE r.user_id = $1 AND (t.completed_at AT TIME ZONE $4)::date BETWEEN $2 AND $3`,
      [candidate.userId, weekStart, weekEnd, candidate.timezone],
    );
    return weeklySummaryEmail({
      minutes,
      goalMinutes: context.goalMinutes,
      stepsCompleted: steps,
      next: context.next,
      links: context.links,
    });
  }

  /** Roadmap mais recente em uso: próxima etapa, meta e links. */
  private async contextOf(
    userId: string,
    token: string,
  ): Promise<{
    next: NextStop | null;
    goalMinutes: number | null;
    links: EmailLinks;
  }> {
    const web = (
      this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const [roadmap] = await this.dataSource.query<RoadmapContextRow[]>(
      `SELECT r.id, r.target_area AS "targetArea", r.answers->>'weeklyTime' AS "weeklyTime",
              nt.id AS "topicId", nt.title AS "topicTitle"
         FROM roadmaps r
         LEFT JOIN LATERAL (
           SELECT t.id, t.title FROM roadmap_topics t JOIN roadmap_modules m ON m.id = t.module_id
            WHERE m.roadmap_id = r.id AND NOT t.is_completed
            ORDER BY m.order_index, t.order_index LIMIT 1
         ) nt ON true
        WHERE r.user_id = $1
        ORDER BY (SELECT max(s.day) FROM study_days s WHERE s.roadmap_id = r.id) DESC NULLS LAST, r.created_at DESC
        LIMIT 1`,
      [userId],
    );
    const hours = roadmap?.weeklyTime
      ? WEEKLY_HOURS[roadmap.weeklyTime]
      : undefined;
    return {
      next: roadmap?.topicTitle
        ? {
            title: roadmap.topicTitle,
            trackLabel: AREA_LABELS[roadmap.targetArea],
          }
        : null,
      goalMinutes: hours ? hours * 60 : null,
      links: {
        continueUrl: roadmap?.topicId
          ? `${web}/roadmaps/${roadmap.id}/topics/${roadmap.topicId}`
          : `${web}/dashboard`,
        settingsUrl: `${web}/conta`,
        unsubscribeUrl: `${web}/email/descadastrar?token=${encodeURIComponent(token)}`,
      },
    };
  }

  /** RFC 8058: descadastro em um clique direto do cliente de e-mail. */
  private unsubscribeHeaders(token: string): Record<string, string> {
    const api = this.config.get<string>('API_PUBLIC_URL');
    if (!api) return {};
    return {
      'List-Unsubscribe': `<${api.replace(/\/$/, '')}/public/unsubscribe/${encodeURIComponent(token)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    };
  }
}
