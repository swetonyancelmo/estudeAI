/* eslint-disable @typescript-eslint/require-await -- dublês assíncronos de repositório/banco */
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type { Mailer } from './mailer';
import type { NotificationSettingsService } from './notification-settings.service';
import { ReminderService } from './reminder.service';

/**
 * Banco falso só com o que importa para a idempotência: a chave única
 * (user, kind, period_key) de email_deliveries e o advisory lock.
 */
function fakeDb() {
  const deliveries = new Map<
    string,
    { id: string; status: string; attempts: number }
  >();
  let locked = false;
  const candidate = {
    userId: 'u1',
    email: 'ana@teste.dev',
    inactivityEnabled: true,
    inactivityDays: 3,
    weeklySummaryEnabled: false,
    sendHour: 19,
    timezone: 'America/Sao_Paulo',
    unsubscribeToken: 'tok',
    signupDay: '2026-11-01',
    lastActiveDay: '2026-12-01',
  };
  const query = jest.fn(async (sql: string, params: unknown[] = []) => {
    if (sql.includes('pg_try_advisory_lock')) {
      if (locked) return [{ locked: false }];
      locked = true;
      return [{ locked: true }];
    }
    if (sql.includes('pg_advisory_unlock')) {
      locked = false;
      return [];
    }
    if (sql.includes('FROM notification_preferences p')) return [candidate];
    if (sql.includes('INSERT INTO email_deliveries')) {
      const key = params.slice(0, 3).join('|');
      const row = deliveries.get(key);
      if (!row) {
        const created = {
          id: `d${deliveries.size + 1}`,
          status: 'sending',
          attempts: 1,
        };
        deliveries.set(key, created);
        return [created];
      }
      if (row.status === 'failed' && row.attempts < 3) {
        row.status = 'sending';
        row.attempts += 1;
        return [row];
      }
      return [];
    }
    if (sql.startsWith('UPDATE email_deliveries')) {
      const row = [...deliveries.values()].find((d) => d.id === params[0]);
      if (row) row.status = sql.includes("'sent'") ? 'sent' : 'failed';
      return [];
    }
    if (sql.includes('FROM roadmaps r')) return [];
    return [];
  });
  const runner = { connect: jest.fn(), release: jest.fn(), query };
  const dataSource = {
    createQueryRunner: () => runner,
    query,
  } as unknown as DataSource;
  return { dataSource, deliveries };
}

function setup(send: jest.Mock) {
  const { dataSource, deliveries } = fakeDb();
  const service = new ReminderService(
    dataSource,
    { get: () => undefined } as unknown as ConfigService,
    { send } as unknown as Mailer,
    {} as NotificationSettingsService,
  );
  return { service, deliveries };
}

const NOW = new Date('2026-12-09T22:30:00Z'); // 19:30 em São Paulo

describe('ReminderService — idempotência', () => {
  it('rodar o cron duas vezes manda UM e-mail', async () => {
    const send = jest.fn((email: unknown) =>
      Promise.resolve({ id: 'msg-1', email }),
    );
    const { service } = setup(send);
    expect(await service.runDue(NOW)).toMatchObject({ sent: 1, duplicates: 0 });
    expect(await service.runDue(NOW)).toMatchObject({ sent: 0, duplicates: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: 'ana@teste.dev',
      idempotencyKey: 'u1:inactivity:since-2026-12-01',
    });
  });

  it('duas rodadas ao mesmo tempo: a segunda nem começa (lock)', async () => {
    const send = jest.fn((email: unknown) =>
      Promise.resolve({ id: 'msg-1', email }),
    );
    const { service } = setup(send);
    const [a, b] = await Promise.all([
      service.runDue(NOW),
      service.runDue(NOW),
    ]);
    expect([a.skipped, b.skipped].sort()).toEqual([false, true]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('falha no provedor fica registrada e pode ser tentada de novo, sem duplicar quem já recebeu', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(new Error('Resend respondeu 500'))
      .mockResolvedValue({ id: 'msg-2' });
    const { service, deliveries } = setup(send);
    expect(await service.runDue(NOW)).toMatchObject({ failed: 1 });
    expect([...deliveries.values()][0].status).toBe('failed');
    expect(await service.runDue(NOW)).toMatchObject({ sent: 1 });
    expect(await service.runDue(NOW)).toMatchObject({ duplicates: 1 });
    expect(send).toHaveBeenCalledTimes(2);
  });
});
