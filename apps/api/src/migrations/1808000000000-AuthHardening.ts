import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Endurecimento do login (docs/AUDITORIA-SEGURANCA.md):
 *
 * - V1: e-mail único sem diferenciar maiúsculas. Os e-mails existentes passam
 *   para minúsculas; se duas contas só diferem na caixa, a migração PARA e
 *   lista os e-mails, porque decidir qual conta fica é coisa de gente.
 * - V2/V10: `email_verified_at` e a tabela `email_tokens` (cadastro pendente e
 *   confirmação de e-mail). Conta do Google já nasce confirmada.
 * - V4: refresh tokens em famílias (um login = uma família). A rotação marca
 *   `revoked_at` em vez de apagar, para reconhecer o reuso de um token antigo.
 */
export class AuthHardening1808000000000 implements MigrationInterface {
  name = 'AuthHardening1808000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const duplicates = (await queryRunner.query(
      `SELECT LOWER(TRIM("email")) AS "email" FROM "users"
        GROUP BY LOWER(TRIM("email")) HAVING COUNT(*) > 1`,
    )) as { email: string }[];
    if (duplicates.length > 0) {
      throw new Error(
        `Contas que só diferem na caixa do e-mail: ${duplicates
          .map((row) => row.email)
          .join(', ')}. Resolva à mão (mescle ou apague uma) e rode de novo.`,
      );
    }
    await queryRunner.query(
      `UPDATE "users" SET "email" = LOWER(TRIM("email"))
        WHERE "email" <> LOWER(TRIM("email"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_email_lower" ON "users" (LOWER("email"))`,
    );

    await queryRunner.query(
      `ALTER TABLE "users" ADD "email_verified_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `UPDATE "users" SET "email_verified_at" = now() WHERE "google_id" IS NOT NULL`,
    );

    await queryRunner.query(`
      CREATE TABLE "email_tokens" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "purpose" character varying(16) NOT NULL,
        "email" character varying NOT NULL,
        "user_id" uuid,
        "password_hash" character varying,
        "token_hash" character varying NOT NULL,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_email_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_email_tokens_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "CHK_email_tokens_purpose"
          CHECK ("purpose" IN ('signup', 'confirm', 'notice')),
        CONSTRAINT "FK_email_tokens_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_email_tokens_email_purpose" ON "email_tokens" ("email", "purpose", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_email_tokens_user" ON "email_tokens" ("user_id")`,
    );

    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "family_id" uuid NOT NULL DEFAULT gen_random_uuid()`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ALTER COLUMN "family_id" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "revoked_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_refresh_tokens_family" ON "refresh_tokens" ("family_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_refresh_tokens_family"`);
    // Token já rotacionado não pode voltar a valer quando a coluna sumir.
    await queryRunner.query(
      `DELETE FROM "refresh_tokens" WHERE "revoked_at" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "revoked_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "family_id"`,
    );
    await queryRunner.query(`DROP TABLE "email_tokens"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "email_verified_at"`,
    );
    await queryRunner.query(`DROP INDEX "UQ_users_email_lower"`);
  }
}
