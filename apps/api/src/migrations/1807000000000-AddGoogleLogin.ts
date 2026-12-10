import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Login com Google. Conta criada pelo Google não tem senha, e `session_version`
 * invalida de uma vez as sessões abertas antes de um vínculo.
 */
export class AddGoogleLogin1807000000000 implements MigrationInterface {
  name = 'AddGoogleLogin1807000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "google_id" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "UQ_users_google_id" UNIQUE ("google_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "session_version" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "session_version" integer NOT NULL DEFAULT 0`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "session_version"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "session_version"`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "google_id"`);
    // Quem só entrava pelo Google fica com um valor que o bcrypt nunca aceita,
    // para o NOT NULL voltar sem apagar conta nenhuma.
    await queryRunner.query(
      `UPDATE "users" SET "password_hash" = '!' WHERE "password_hash" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL`,
    );
  }
}
