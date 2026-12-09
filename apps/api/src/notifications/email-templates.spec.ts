import {
  escapeHtml,
  inactivityEmail,
  weeklySummaryEmail,
} from './email-templates';

const links = {
  continueUrl: 'https://site/roadmaps/r/topics/t',
  settingsUrl: 'https://site/conta',
  unsubscribeUrl: 'https://site/email/descadastrar?token=abc',
};

describe('e-mails de lembrete', () => {
  it('todo e-mail tem o link de descadastro e o motivo, em HTML e texto', () => {
    for (const email of [
      inactivityEmail({
        daysInactive: 4,
        inactivityDays: 3,
        next: { title: 'Flexbox', trackLabel: 'Frontend' },
        links,
      }),
      weeklySummaryEmail({
        minutes: 130,
        goalMinutes: 900,
        stepsCompleted: 2,
        next: null,
        links,
      }),
    ]) {
      expect(email.html).toContain(links.unsubscribeUrl);
      expect(email.text).toContain(links.unsubscribeUrl);
      expect(email.text).toContain('Você recebeu este e-mail porque');
    }
  });

  it('conteúdo do lembrete de inatividade', () => {
    const email = inactivityEmail({
      daysInactive: 4,
      inactivityDays: 3,
      next: { title: 'Flexbox', trackLabel: 'Frontend' },
      links,
    });
    expect(email.subject).toBe('Sua próxima etapa: Flexbox');
    expect(email.text).toContain('Faz 4 dias desde o seu último estudo');
  });

  it('resumo semanal com meta', () => {
    const email = weeklySummaryEmail({
      minutes: 130,
      goalMinutes: 900,
      stepsCompleted: 1,
      next: null,
      links,
    });
    expect(email.subject).toBe('Sua semana: 2 h 10 min de estudo');
    expect(email.text).toContain('2 h 10 min de 15 h da sua meta (14%)');
    expect(email.text).toContain('1 etapa concluída');
  });

  it('título vindo do banco é escapado no HTML', () => {
    const email = inactivityEmail({
      daysInactive: 3,
      inactivityDays: 3,
      next: { title: '<script>x</script>', trackLabel: 'Frontend' },
      links,
    });
    expect(email.html).not.toContain('<script>');
    expect(escapeHtml('"a" & <b>')).toBe('&quot;a&quot; &amp; &lt;b&gt;');
  });
});
