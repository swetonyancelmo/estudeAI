import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * C4 — eventos de produto. Aditiva. Só nome, ids e data: nenhuma coluna para
 * e-mail, IP ou navegador. Apagar a conta apaga os eventos dela (CASCADE);
 * eventos de visitante (link aberto) não têm pessoa.
 */
export class AddProductEvents1804000000000 implements MigrationInterface {
  name = 'AddProductEvents1804000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "product_events" (
        "id" bigserial NOT NULL,
        "name" varchar(40) NOT NULL,
        "user_id" uuid,
        "roadmap_id" uuid,
        "dedupe_key" varchar,
        "occurred_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_product_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_product_events_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_product_events_roadmap" FOREIGN KEY ("roadmap_id") REFERENCES "roadmaps"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_product_events_dedupe" ON "product_events" ("name", "dedupe_key") WHERE "dedupe_key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_product_events_name_user" ON "product_events" ("name", "user_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "product_events"`);
  }
}
