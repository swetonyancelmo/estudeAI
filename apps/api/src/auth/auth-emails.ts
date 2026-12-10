import {
  escapeHtml,
  type EmailContent,
} from '../notifications/email-templates';

function layout(
  title: string,
  paragraphs: string[],
  cta: { label: string; url: string } | null,
  footer: string,
): string {
  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${escapeHtml(p)}</p>`,
    )
    .join('');
  const button = cta
    ? `<p style="margin:24px 0"><a href="${escapeHtml(cta.url)}" style="background:#d9441c;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;display:inline-block">${escapeHtml(cta.label)}</a></p>`
    : '';
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#faf6f0;font-family:Arial,Helvetica,sans-serif;color:#1d1a17">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="margin:0 0 24px;font-size:20px;font-weight:bold">estude<span style="color:#d9441c">AI</span></p>
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(title)}</h1>
${body}${button}
<hr style="border:none;border-top:1px solid #e4ddd3;margin:24px 0">
<p style="margin:0;font-size:13px;color:#6b625a">${escapeHtml(footer)}</p>
</div></body></html>`;
}

const NOT_YOU =
  'Se não foi você, ignore este e-mail: sem abrir o link, nada acontece.';

/** Link do cadastro. A pessoa abre e digita a senha que escolheu. */
export function signupEmail(link: string): EmailContent {
  const paragraphs = [
    'Falta um passo para criar sua conta: abra o link abaixo e digite a senha que você escolheu no cadastro.',
    'O link vale por 24 horas.',
  ];
  return {
    subject: 'Confirme seu e-mail para criar a conta no estudeAI',
    html: layout(
      'Confirme seu e-mail',
      paragraphs,
      { label: 'Criar minha conta', url: link },
      NOT_YOU,
    ),
    text: `${paragraphs.join('\n\n')}\n\n${link}\n\n--\n${NOT_YOU}\n`,
  };
}

/** Alguém tentou cadastrar um e-mail que já tem conta. */
export function existingAccountEmail(loginUrl: string): EmailContent {
  const paragraphs = [
    'Alguém tentou criar uma conta no estudeAI com este e-mail, mas ele já tem conta.',
    'Para entrar, use sua senha ou o botão do Google na tela de login.',
  ];
  return {
    subject: 'Você já tem conta no estudeAI',
    html: layout(
      'Você já tem conta',
      paragraphs,
      { label: 'Entrar', url: loginUrl },
      'Se não foi você, ignore este e-mail: sua conta continua como estava.',
    ),
    text: `${paragraphs.join('\n\n')}\n\n${loginUrl}\n`,
  };
}

/** Confirmação do e-mail de uma conta antiga (pedida na tela da conta). */
export function confirmEmail(link: string): EmailContent {
  const paragraphs = [
    'Abra o link abaixo, com a sua conta aberta no navegador, para confirmar que este e-mail é seu.',
    'O link vale por 24 horas.',
  ];
  return {
    subject: 'Confirme seu e-mail no estudeAI',
    html: layout(
      'Confirme seu e-mail',
      paragraphs,
      { label: 'Confirmar e-mail', url: link },
      NOT_YOU,
    ),
    text: `${paragraphs.join('\n\n')}\n\n${link}\n\n--\n${NOT_YOU}\n`,
  };
}
