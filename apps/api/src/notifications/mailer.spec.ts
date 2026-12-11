import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { Mailer, type OutgoingEmail } from './mailer';

jest.mock('nodemailer', () => ({
  __esModule: true,
  default: { createTransport: jest.fn() },
}));

const createTransport = nodemailer.createTransport as jest.Mock;

function mailer(env: Record<string, string>): Mailer {
  const config = { get: (key: string) => env[key] } as unknown as ConfigService;
  return new Mailer(config);
}

const email: OutgoingEmail = {
  to: 'pessoa@x.com',
  subject: 'Assunto',
  html: '<p>oi</p>',
  text: 'oi',
  headers: { 'List-Unsubscribe': '<https://api/unsub>' },
  idempotencyKey: 'u1:k:p',
};

describe('Mailer', () => {
  beforeEach(() => createTransport.mockReset());
  afterEach(() => jest.restoreAllMocks());

  describe('escolha do transporte', () => {
    it('sem configuração nenhuma: outbox', () => {
      expect(mailer({}).mode).toBe('outbox');
    });

    it('com SMTP_HOST: smtp, mesmo havendo RESEND_API_KEY', () => {
      expect(
        mailer({ SMTP_HOST: 'smtp.x.com', RESEND_API_KEY: 're_1' }).mode,
      ).toBe('smtp');
    });

    it('só com RESEND_API_KEY: resend', () => {
      expect(mailer({ RESEND_API_KEY: 're_1' }).mode).toBe('resend');
    });

    it('EMAIL_TRANSPORT manda (Render grátis: resend mesmo com SMTP configurado)', () => {
      expect(
        mailer({
          EMAIL_TRANSPORT: 'resend',
          SMTP_HOST: 'smtp.x.com',
          RESEND_API_KEY: 're_1',
        }).mode,
      ).toBe('resend');
    });

    it('EMAIL_TRANSPORT inválido derruba o boot', () => {
      expect(() => mailer({ EMAIL_TRANSPORT: 'pombo' }).onModuleInit()).toThrow(
        /EMAIL_TRANSPORT inválido/,
      );
    });

    it('transporte escolhido sem a configuração dele derruba o boot', () => {
      expect(() => mailer({ EMAIL_TRANSPORT: 'smtp' }).onModuleInit()).toThrow(
        /SMTP_HOST/,
      );
      expect(() =>
        mailer({ EMAIL_TRANSPORT: 'resend' }).onModuleInit(),
      ).toThrow(/RESEND_API_KEY/);
    });
  });

  describe('smtp (Nodemailer)', () => {
    let sendMail: jest.Mock;

    beforeEach(() => {
      sendMail = jest.fn().mockResolvedValue({ messageId: '<abc@x>' });
      createTransport.mockReturnValue({ sendMail });
    });

    it('porta 587: STARTTLS obrigatório, com autenticação e timeouts curtos', async () => {
      const result = await mailer({
        SMTP_HOST: 'smtp.gmail.com',
        SMTP_PORT: '587',
        SMTP_USER: 'conta@gmail.com',
        SMTP_PASS: 'senha-de-app',
        EMAIL_FROM: 'estudeAI <conta@gmail.com>',
      }).send(email);

      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
          requireTLS: true,
          auth: { user: 'conta@gmail.com', pass: 'senha-de-app' },
          connectionTimeout: 10_000,
        }),
      );
      expect(sendMail).toHaveBeenCalledWith({
        from: 'estudeAI <conta@gmail.com>',
        to: 'pessoa@x.com',
        subject: 'Assunto',
        html: '<p>oi</p>',
        text: 'oi',
        headers: { 'List-Unsubscribe': '<https://api/unsub>' },
      });
      expect(result).toEqual({ id: '<abc@x>' });
    });

    it('porta 465: TLS direto', async () => {
      await mailer({ SMTP_HOST: 'smtp.x.com', SMTP_PORT: '465' }).send(email);
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ port: 465, secure: true, auth: undefined }),
      );
    });

    it('outra porta (Mailpit local): sem exigir TLS', async () => {
      await mailer({ SMTP_HOST: 'localhost', SMTP_PORT: '1025' }).send(email);
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          port: 1025,
          secure: false,
          requireTLS: false,
        }),
      );
    });

    it('sem EMAIL_FROM, o remetente é a própria conta SMTP', async () => {
      await mailer({ SMTP_HOST: 'smtp.x.com', SMTP_USER: 'eu@x.com' }).send(
        email,
      );
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'estudeAI <eu@x.com>' }),
      );
    });

    it('reaproveita a mesma conexão entre envios', async () => {
      const instance = mailer({ SMTP_HOST: 'smtp.x.com' });
      await instance.send(email);
      await instance.send(email);
      expect(createTransport).toHaveBeenCalledTimes(1);
      expect(sendMail).toHaveBeenCalledTimes(2);
    });

    it('erro do servidor SMTP sobe para quem chamou', async () => {
      sendMail.mockRejectedValue(new Error('Connection timeout'));
      await expect(
        mailer({ SMTP_HOST: 'smtp.x.com' }).send(email),
      ).rejects.toThrow('Connection timeout');
    });
  });

  describe('resend (HTTP)', () => {
    it('manda pela API com a chave de idempotência', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(Response.json({ id: 're-123' }));

      const result = await mailer({ RESEND_API_KEY: 're_1' }).send(email);

      expect(result).toEqual({ id: 're-123' });
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.resend.com/emails');
      expect(init?.headers).toMatchObject({
        authorization: 'Bearer re_1',
        'idempotency-key': 'u1:k:p',
      });
      expect(JSON.parse(init?.body as string)).toMatchObject({
        from: 'estudeAI <onboarding@resend.dev>',
        to: ['pessoa@x.com'],
      });
      expect(createTransport).not.toHaveBeenCalled();
    });

    it('resposta de erro vira exceção', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(new Response('quota', { status: 429 }));
      await expect(
        mailer({ RESEND_API_KEY: 're_1' }).send(email),
      ).rejects.toThrow('Resend respondeu 429');
    });
  });

  describe('outbox', () => {
    it('grava html e json no diretório, sem rede', async () => {
      const dir = mkdtempSync(join(tmpdir(), 'outbox-'));
      const fetchMock = jest.spyOn(global, 'fetch');
      try {
        const { id } = await mailer({ EMAIL_OUTBOX_DIR: dir }).send(email);
        expect(readdirSync(dir).sort()).toEqual([`${id}.html`, `${id}.json`]);
        expect(
          JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')),
        ).toMatchObject({ to: 'pessoa@x.com', subject: 'Assunto' });
        expect(fetchMock).not.toHaveBeenCalled();
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
