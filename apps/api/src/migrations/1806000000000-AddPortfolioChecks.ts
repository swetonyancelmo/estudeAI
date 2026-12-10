import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Checklist de portfólio. Aditiva: uma linha por item marcado; apagar a conta
 * apaga o progresso (CASCADE).
 */
export class AddPortfolioChecks1806000000000 implements MigrationInterface {
  name = 'AddPortfolioChecks1806000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "portfolio_checks" (
        "user_id" uuid NOT NULL,
        "item_id" varchar(40) NOT NULL,
        "checked_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_portfolio_checks" PRIMARY KEY ("user_id", "item_id"),
        CONSTRAINT "FK_portfolio_checks_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "portfolio_checks"`);
  }
}
