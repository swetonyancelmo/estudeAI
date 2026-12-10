import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Roteiro dos projetos (o que entregar, passo a passo, como saber que
 * terminou). Aditiva: coluna nula, preenchida pelo sync das trilhas no boot.
 */
export class AddProjectGuide1805000000000 implements MigrationInterface {
  name = 'AddProjectGuide1805000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "track_modules" ADD "project_guide" jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "track_modules" DROP COLUMN "project_guide"`,
    );
  }
}
