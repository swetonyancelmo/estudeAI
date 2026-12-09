// Meta semanal (horas por semana declaradas no wizard). Semana de segunda a
// domingo, no dia LOCAL de quem estuda (o mesmo critério da evolução).

export interface WeeklyGoalSummary {
  /** A semana ainda não teve nenhum minuto de estudo. */
  idle: boolean;
  minutes: number;
  goalMinutes: number | null;
  /** 0–100; nulo sem meta. */
  percent: number | null;
  /** Quanto falta para a meta (0 se já bateu); nulo sem meta. */
  remainingMinutes: number | null;
  /** Dias que ainda restam na semana, contando hoje (domingo = 1). */
  daysLeft: number;
}

/** `today` no formato YYYY-MM-DD. */
export function weeklyGoalSummary(
  minutes: number,
  goalMinutes: number | null,
  today: string,
): WeeklyGoalSummary {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = domingo
  const sinceMonday = (weekday + 6) % 7;
  const hasGoal = goalMinutes !== null && goalMinutes > 0;
  return {
    idle: minutes <= 0,
    minutes,
    goalMinutes: hasGoal ? goalMinutes : null,
    percent: hasGoal ? Math.min(Math.round((minutes / goalMinutes) * 100), 100) : null,
    remainingMinutes: hasGoal ? Math.max(goalMinutes - minutes, 0) : null,
    daysLeft: 7 - sinceMonday,
  };
}
