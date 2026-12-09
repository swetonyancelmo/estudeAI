import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Validação automática dos links de materiais (A.5).
 *
 * Uma linha por URL DISTINTA (não por cópia de roadmap): a mesma doc aparece
 * em centenas de roadmaps e só precisa ser testada uma vez. Nada aponta para
 * cá por FK; quem lê casa pela URL. Só acrescenta: remover a tabela não toca
 * em nenhum dado de usuário.
 */
export class AddLinkChecks1800000000000 implements MigrationInterface {
  name = 'AddLinkChecks1800000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "link_checks" (
        "url" text PRIMARY KEY,
        "kind" varchar NOT NULL,
        "status" varchar NOT NULL,
        "http_status" int,
        "reason" text,
        "failures" int NOT NULL DEFAULT 0,
        "first_broken_at" timestamptz,
        "checked_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_link_checks_status" ON "link_checks" ("status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "link_checks"`);
  }
}
