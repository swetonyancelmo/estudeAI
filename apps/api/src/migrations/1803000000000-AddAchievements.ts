import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * C3 — conquistas verificáveis. Aditiva: uma tabela nova e uma coluna
 * opcional em `users` (nome público, nulo = não mostrar). A conquista guarda
 * uma foto do momento (trilha, estação, %, minutos); apagar o roadmap não
 * apaga o registro (`roadmap_id` vira nulo), apagar a conta apaga tudo.
 */
export class AddAchievements1803000000000 implements MigrationInterface {
  name = 'AddAchievements1803000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "public_name" varchar(60)`,
    );
    await queryRunner.query(`
      CREATE TABLE "achievements" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar(11) NOT NULL,
        "user_id" uuid NOT NULL,
        "roadmap_id" uuid,
        "kind" varchar NOT NULL,
        "dedupe_key" varchar NOT NULL,
        "target_area" varchar NOT NULL,
        "track_title" varchar NOT NULL,
        "station_title" varchar,
        "station_number" int,
        "stations_total" int NOT NULL,
        "percent" numeric(5,1) NOT NULL,
        "minutes_studied" int NOT NULL DEFAULT 0,
        "completed_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_achievements" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_achievements_code" UNIQUE ("code"),
        CONSTRAINT "UQ_achievements_dedupe" UNIQUE ("user_id", "dedupe_key"),
        CONSTRAINT "CHK_achievements_kind" CHECK ("kind" IN ('station', 'roadmap')),
        CONSTRAINT "FK_achievements_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_achievements_roadmap" FOREIGN KEY ("roadmap_id") REFERENCES "roadmaps"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_achievements_roadmap" ON "achievements" ("roadmap_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "achievements"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "public_name"`);
  }
}
