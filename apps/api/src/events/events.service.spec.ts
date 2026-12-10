import type { DataSource } from 'typeorm';
import { EventsService, localDay, rate, toMetrics } from './events.service';
import { PublicController, ShareController } from '../sharing/share.controller';
import type { ShareService } from '../sharing/share.service';

describe('métricas', () => {
  it('taxa com uma casa; base zero não vira 0%', () => {
    expect(rate(1, 3)).toEqual({ count: 1, base: 3, percent: 33.3 });
    expect(rate(0, 0)).toEqual({ count: 0, base: 0, percent: null });
  });

  it('dia local é o do Brasil (23h30 em SP ainda é o mesmo dia)', () => {
    expect(localDay(new Date('2026-12-10T02:30:00Z'))).toBe('2026-12-09');
  });

  it('linha do banco vira o DTO do painel', () => {
    const dto = toMetrics({
      since: new Date('2026-12-01T00:00:00Z'),
      signups: 10,
      created: 8,
      first_topic: 5,
      day2_base: 6,
      day2: 3,
      week2_base: 0,
      week2: 0,
      creators: 8,
      publishers: 2,
      opens: 7,
      opens_30d: 4,
    });
    expect(dto.firstTopicCompleted).toEqual({
      count: 5,
      base: 10,
      percent: 50,
    });
    expect(dto.returnedDay2.percent).toBe(50);
    expect(dto.returnedWeek2.percent).toBeNull();
    expect(dto.publishedRoadmap).toEqual({ count: 2, base: 8, percent: 25 });
    expect(dto.shareOpens).toEqual({ total: 7, last30Days: 4 });
  });
});

describe('EventsService.track', () => {
  it('grava só nome, ids e chave; com chave repetida o banco ignora', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const events = new EventsService({ query } as unknown as DataSource);
    await events.track('first_topic_completed', {
      userId: 'u1',
      roadmapId: 'r1',
      dedupeKey: 'u1',
    });
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(
      'ON CONFLICT (name, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING',
    );
    expect(params).toEqual(['first_topic_completed', 'u1', 'r1', 'u1']);
  });

  it('falha no banco não derruba quem chamou', async () => {
    const query = jest.fn().mockRejectedValue(new Error('conexão caiu'));
    const events = new EventsService({ query } as unknown as DataSource);
    await expect(
      events.track('signup', { userId: 'u1' }),
    ).resolves.toBeUndefined();
  });

  it('active_day tem chave por pessoa e dia', async () => {
    const query = jest.fn().mockResolvedValue([]);
    const events = new EventsService({ query } as unknown as DataSource);
    await events.activeDay('u1', new Date('2026-12-09T15:00:00Z'));
    expect((query.mock.calls[0] as [string, unknown[]])[1]).toEqual([
      'active_day',
      'u1',
      null,
      'u1:2026-12-09',
    ]);
  });
});

describe('eventos do compartilhamento', () => {
  const track = jest.fn();
  beforeEach(() => track.mockReset());

  it('roadmap_published só numa publicação NOVA', async () => {
    const update = jest
      .fn()
      .mockResolvedValueOnce({ settings: {}, published: true })
      .mockResolvedValueOnce({ settings: {}, published: false });
    const controller = new ShareController(
      { update } as unknown as ShareService,
      { track } as never,
    );
    const user = { id: 'u1', email: 'x', emailVerified: true };
    await controller.update(user, 'r1', { isPublic: true });
    await controller.update(user, 'r1', {
      isPublic: true,
      showProgress: false,
    });
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('roadmap_published', {
      userId: 'u1',
      roadmapId: 'r1',
      dedupeKey: 'r1',
    });
  });

  it('abertura de link só conta para roadmap publicado, e sem dado do visitante', async () => {
    const publicRoadmapId = jest
      .fn()
      .mockResolvedValueOnce('r1')
      .mockResolvedValueOnce(null);
    const controller = new PublicController(
      { publicRoadmapId } as unknown as ShareService,
      { track } as never,
    );
    await controller.view('devops-abc');
    await controller.view('privado-xyz');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('share_opened', { roadmapId: 'r1' });
  });
});
