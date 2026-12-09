import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * C1 — roadmap público. Só colunas novas, todas com padrão seguro: todo
 * roadmap que já existe continua PRIVADO (`is_public = false`) e sem slug.
 */
export class AddRoadmapSharing1801000000000 implements MigrationInterface {
  name = 'AddRoadmapSharing1801000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "roadmaps"
        ADD "share_slug" varchar,
        ADD "is_public" boolean NOT NULL DEFAULT false,
        ADD "share_progress" boolean NOT NULL DEFAULT true,
        ADD "published_at" timestamptz
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_roadmaps_share_slug" ON "roadmaps" ("share_slug")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_roadmaps_public" ON "roadmaps" ("published_at") WHERE "is_public"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_roadmaps_public"`);
    await queryRunner.query(`DROP INDEX "UQ_roadmaps_share_slug"`);
    await queryRunner.query(`
      ALTER TABLE "roadmaps"
        DROP COLUMN "published_at",
        DROP COLUMN "share_progress",
        DROP COLUMN "is_public",
        DROP COLUMN "share_slug"
    `);
  }
}
