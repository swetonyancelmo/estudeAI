import {
  daysBetween,
  localClock,
  planReminders,
  type ReminderCandidate,
} from './reminder-plan';

const base: ReminderCandidate = {
  inactivityEnabled: true,
  inactivityDays: 3,
  weeklySummaryEnabled: false,
  sendHour: 19,
  timezone: 'America/Sao_Paulo',
  lastActiveDay: '2026-12-06',
  signupDay: '2026-11-01',
};
// 2026-12-09 (quarta) 22:30 UTC = 19:30 em São Paulo (UTC-3).
const WED_1930 = new Date('2026-12-09T22:30:00Z');

describe('localClock', () => {
  it('dia, hora e dia da semana no fuso da pessoa', () => {
    expect(localClock(WED_1930, 'America/Sao_Paulo')).toEqual({
      day: '2026-12-09',
      hour: 19,
      weekday: 3,
    });
    // Mesmo instante já é quinta em Lisboa.
    expect(
      localClock(new Date('2026-12-10T01:30:00Z'), 'Europe/Lisbon'),
    ).toMatchObject({ day: '2026-12-10', hour: 1 });
  });
});

describe('planReminders', () => {
  it('antes da hora escolhida, nada', () => {
    expect(planReminders(base, new Date('2026-12-09T20:00:00Z'))).toEqual([]); // 17h local
  });

  it('3 dias sem estudar com limite de 3: um lembrete com chave pelo último dia ativo', () => {
    expect(planReminders(base, WED_1930)).toEqual([
      { kind: 'inactivity', periodKey: 'since-2026-12-06', daysInactive: 3 },
    ]);
  });

  it('a chave não muda nos dias seguintes da mesma pausa (um lembrete por pausa)', () => {
    const nextDay = planReminders(base, new Date('2026-12-10T22:30:00Z'));
    expect(nextDay[0].periodKey).toBe('since-2026-12-06');
  });

  it('abaixo do limite, nada; sem estudo nenhum, conta do cadastro', () => {
    expect(
      planReminders({ ...base, lastActiveDay: '2026-12-08' }, WED_1930),
    ).toEqual([]);
    expect(
      planReminders({ ...base, lastActiveDay: null }, WED_1930)[0].periodKey,
    ).toBe('since-2026-11-01');
  });

  it('resumo semanal só na segunda, sobre a semana anterior', () => {
    const weekly = {
      ...base,
      inactivityEnabled: false,
      weeklySummaryEnabled: true,
    };
    expect(planReminders(weekly, WED_1930)).toEqual([]);
    const monday = new Date('2026-12-07T22:30:00Z');
    expect(planReminders(weekly, monday)).toEqual([
      { kind: 'weekly', periodKey: 'week-2026-11-30', weekStart: '2026-11-30' },
    ]);
  });

  it('tudo desligado, nada', () => {
    expect(
      planReminders({ ...base, inactivityEnabled: false }, WED_1930),
    ).toEqual([]);
  });

  it('daysBetween', () => {
    expect(daysBetween('2026-12-06', '2026-12-09')).toBe(3);
  });
});
