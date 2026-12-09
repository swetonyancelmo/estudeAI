/**
 * Decide QUAIS e-mails uma pessoa deve receber agora. Função pura (sem banco,
 * sem relógio): o serviço passa o "agora" e o que sabe da pessoa.
 *
 * - Inatividade: `inactivityDays` ou mais dias sem estudar (contando do
 *   último dia com estudo; sem estudo nenhum, do dia do cadastro). A chave do
 *   período é o último dia ativo: UM lembrete por pausa, não um por dia.
 * - Resumo semanal: segunda-feira, sobre a semana anterior (seg–dom).
 *
 * Ambos só a partir da hora escolhida, no fuso da pessoa. "A partir de", e não
 * "exatamente às": se o agendador atrasar ou pular uma hora, o e-mail sai na
 * rodada seguinte do mesmo dia; a chave de período impede repetição.
 */

export type ReminderKind = 'inactivity' | 'weekly';

export interface ReminderCandidate {
  inactivityEnabled: boolean;
  inactivityDays: number;
  weeklySummaryEnabled: boolean;
  sendHour: number;
  timezone: string;
  /** Último dia LOCAL com estudo ou etapa concluída (YYYY-MM-DD); nulo se nunca. */
  lastActiveDay: string | null;
  /** Dia do cadastro (YYYY-MM-DD). */
  signupDay: string;
}

export interface PlannedReminder {
  kind: ReminderKind;
  periodKey: string;
  /** Inatividade: dias desde o último estudo. */
  daysInactive?: number;
  /** Resumo: segunda-feira da semana resumida. */
  weekStart?: string;
}

export interface LocalClock {
  day: string;
  hour: number;
  /** 0 = domingo … 6 = sábado. */
  weekday: number;
}

/** Dia, hora e dia da semana LOCAIS de `now` no fuso `timeZone`. */
export function localClock(now: Date, timeZone: string): LocalClock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(now);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? '';
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    weekday: weekdays.indexOf(get('weekday')),
  };
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

const MS_PER_DAY = 86_400_000;

export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      MS_PER_DAY,
  );
}

export function shiftDay(day: string, amount: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + amount * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

export function planReminders(
  candidate: ReminderCandidate,
  now: Date,
): PlannedReminder[] {
  const clock = localClock(now, candidate.timezone);
  if (clock.hour < candidate.sendHour) return [];

  const planned: PlannedReminder[] = [];
  if (candidate.inactivityEnabled) {
    const since = candidate.lastActiveDay ?? candidate.signupDay;
    const daysInactive = daysBetween(since, clock.day);
    if (daysInactive >= candidate.inactivityDays) {
      planned.push({
        kind: 'inactivity',
        periodKey: `since-${since}`,
        daysInactive,
      });
    }
  }
  if (candidate.weeklySummaryEnabled && clock.weekday === 1) {
    const weekStart = shiftDay(clock.day, -7);
    planned.push({ kind: 'weekly', periodKey: `week-${weekStart}`, weekStart });
  }
  return planned;
}
