/**
 * E-mails de lembrete: curtos, em texto e HTML simples (sem imagem remota,
 * sem rastreamento de abertura). Todo e-mail diz por que chegou e traz o link
 * de descadastro.
 */

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
}

export interface EmailLinks {
  /** Onde continuar (sala de estudo da próxima etapa ou o dashboard). */
  continueUrl: string;
  settingsUrl: string;
  unsubscribeUrl: string;
}

export interface NextStop {
  title: string;
  trackLabel: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function layout(
  title: string,
  paragraphs: string[],
  cta: string,
  links: EmailLinks,
  why: string,
): string {
  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${p}</p>`,
    )
    .join('');
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#faf6f0;font-family:Arial,Helvetica,sans-serif;color:#1d1a17">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 24px;font-size:20px;font-weight:bold">estude<span style="color:#d9441c">AI</span></p>
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)}</h1>
${body}
<p style="margin:24px 0"><a href="${escapeHtml(links.continueUrl)}" style="background:#d9441c;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;display:inline-block">${escapeHtml(cta)}</a></p>
<hr style="border:none;border-top:1px solid #e4ddd3;margin:24px 0">
<p style="margin:0 0 8px;font-size:13px;color:#6b625a">${escapeHtml(why)}</p>
<p style="margin:0;font-size:13px;color:#6b625a"><a href="${escapeHtml(links.settingsUrl)}" style="color:#6b625a">Mudar frequência e horário</a> · <a href="${escapeHtml(links.unsubscribeUrl)}" style="color:#6b625a">Descadastrar de todos os lembretes</a></p>
</div></body></html>`;
}

function footerText(links: EmailLinks, why: string): string {
  return `\n\n--\n${why}\nMudar frequência e horário: ${links.settingsUrl}\nDescadastrar de todos os lembretes: ${links.unsubscribeUrl}\n`;
}

export function inactivityEmail(input: {
  daysInactive: number;
  inactivityDays: number;
  next: NextStop | null;
  links: EmailLinks;
}): EmailContent {
  const days = `${input.daysInactive} ${input.daysInactive === 1 ? 'dia' : 'dias'}`;
  const subject = input.next
    ? `Sua próxima etapa: ${input.next.title}`
    : 'Que tal 10 minutos de estudo hoje?';
  const lines = [
    `Faz ${days} desde o seu último estudo no estudeAI.`,
    input.next
      ? `A próxima etapa da Trilha ${input.next.trackLabel} é <strong>${escapeHtml(input.next.title)}</strong>.`
      : 'Seu roadmap continua onde você parou.',
    '10 minutos hoje já retomam o ritmo.',
  ];
  const why = `Você recebeu este e-mail porque ativou o lembrete depois de ${input.inactivityDays} dias sem estudar.`;
  return {
    subject,
    html: layout(subject, lines, 'Continuar de onde parei', input.links, why),
    text:
      `${lines.map((l) => l.replace(/<[^>]+>/g, '')).join('\n')}\n\nContinuar: ${input.links.continueUrl}` +
      footerText(input.links, why),
  };
}

export function weeklySummaryEmail(input: {
  minutes: number;
  goalMinutes: number | null;
  stepsCompleted: number;
  next: NextStop | null;
  links: EmailLinks;
}): EmailContent {
  const goal = input.goalMinutes
    ? ` de ${formatMinutes(input.goalMinutes)} da sua meta (${Math.min(Math.round((input.minutes / input.goalMinutes) * 100), 100)}%)`
    : '';
  const subject =
    input.minutes > 0
      ? `Sua semana: ${formatMinutes(input.minutes)} de estudo`
      : 'Sua semana no estudeAI';
  const lines = [
    input.minutes > 0
      ? `Na semana passada você estudou <strong>${formatMinutes(input.minutes)}</strong>${goal}.`
      : 'Na semana passada não houve estudo registrado. Uma semana nova começa hoje.',
    `${input.stepsCompleted} ${input.stepsCompleted === 1 ? 'etapa concluída' : 'etapas concluídas'}.`,
    input.next
      ? `Próxima etapa: <strong>${escapeHtml(input.next.title)}</strong> (Trilha ${escapeHtml(input.next.trackLabel)}).`
      : 'Bom estudo nesta semana.',
  ];
  const why =
    'Você recebeu este e-mail porque ativou o resumo semanal do estudeAI.';
  return {
    subject,
    html: layout(subject, lines, 'Abrir meu roadmap', input.links, why),
    text:
      `${lines.map((l) => l.replace(/<[^>]+>/g, '')).join('\n')}\n\nAbrir: ${input.links.continueUrl}` +
      footerText(input.links, why),
  };
}
