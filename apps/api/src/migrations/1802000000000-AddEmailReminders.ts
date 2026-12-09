import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * C2 — lembretes por e-mail. Duas tabelas novas, nada alterado:
 *
 * - `notification_preferences`: uma linha por pessoa, criada quando ela abre
 *   as configurações. Tudo DESLIGADO por padrão. `channel` já prevê outro
 *   canal (WhatsApp) sem migração nova.
 * - `email_deliveries`: o registro de cada envio. A chave única
 *   (user, kind, period_key) é a idempotência: a linha é reservada ANTES de
 *   enviar, então duas rodadas do cron nunca mandam o mesmo lembrete.
 */
export class AddEmailReminders1802000000000 implements MigrationInterface {
  name = 'AddEmailReminders1802000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "notification_preferences" (
        "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
        "channel" varchar NOT NULL DEFAULT 'email',
        "inactivity_enabled" boolean NOT NULL DEFAULT false,
        "inactivity_days" int NOT NULL DEFAULT 3,
        "weekly_summary_enabled" boolean NOT NULL DEFAULT false,
        "send_hour" int NOT NULL DEFAULT 19 CHECK ("send_hour" BETWEEN 0 AND 23),
        "timezone" varchar NOT NULL DEFAULT 'America/Sao_Paulo',
        "unsubscribe_token" varchar NOT NULL UNIQUE,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "email_deliveries" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "kind" varchar NOT NULL,
        "period_key" varchar NOT NULL,
        "status" varchar NOT NULL,
        "attempts" int NOT NULL DEFAULT 1,
        "provider_id" varchar,
        "error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "sent_at" timestamptz,
        CONSTRAINT "UQ_email_deliveries_period" UNIQUE ("user_id", "kind", "period_key")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "email_deliveries"`);
    await queryRunner.query(`DROP TABLE "notification_preferences"`);
  }
}
