import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExtendProjectBrief1795435000000 implements MigrationInterface {
  name = 'ExtendProjectBrief1795435000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "projects"
      ADD COLUMN "industry" varchar(100),
      ADD COLUMN "proposed_solution" varchar(5000),
      ADD COLUMN "innovation" varchar(3000)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "projects"
      DROP COLUMN "innovation", DROP COLUMN "proposed_solution", DROP COLUMN "industry"`);
  }
}
