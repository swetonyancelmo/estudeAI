import { weeklyGoalSummary } from '@estudeai/shared-types';

describe('weeklyGoalSummary (meta da semana no dashboard)', () => {
  it('semana sem estudo é "idle": o dashboard troca os zeros por um convite', () => {
    expect(weeklyGoalSummary(0, 900, '2026-12-09')).toEqual({
      idle: true,
      minutes: 0,
      goalMinutes: 900,
      percent: 0,
      remainingMinutes: 900,
      daysLeft: 5, // quarta: qua, qui, sex, sáb, dom
    });
  });

  it('dias restantes contam hoje: segunda = 7, domingo = 1', () => {
    expect(weeklyGoalSummary(10, 300, '2026-12-07').daysLeft).toBe(7);
    expect(weeklyGoalSummary(10, 300, '2026-12-13').daysLeft).toBe(1);
  });

  it('percentual arredondado e limitado a 100', () => {
    expect(weeklyGoalSummary(130, 900, '2026-12-09')).toMatchObject({
      idle: false,
      percent: 14,
      remainingMinutes: 770,
    });
    expect(weeklyGoalSummary(1000, 900, '2026-12-09')).toMatchObject({
      percent: 100,
      remainingMinutes: 0,
    });
  });

  it('roadmap antigo, sem meta: só os minutos', () => {
    expect(weeklyGoalSummary(45, null, '2026-12-09')).toMatchObject({
      goalMinutes: null,
      percent: null,
      remainingMinutes: null,
    });
  });
});
