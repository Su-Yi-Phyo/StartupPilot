import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProjectValidations1795500000000 implements MigrationInterface {
  name = 'CreateProjectValidations1795500000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "project_validations" (
      "id" uuid NOT NULL, "project_id" uuid NOT NULL, "submitted_brief" jsonb NOT NULL, "result" jsonb NOT NULL,
      "overall_score" integer NOT NULL, "model" varchar(100) NOT NULL, "prompt_version" varchar(50) NOT NULL,
      "schema_version" varchar(20) NOT NULL, "processing_acknowledged_at" timestamptz NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_project_validations" PRIMARY KEY ("id"),
      CONSTRAINT "CHK_validations_score" CHECK ("overall_score" BETWEEN 0 AND 100),
      CONSTRAINT "FK_validations_project" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
    )`);
    await queryRunner.query('CREATE INDEX "IDX_validations_project_created_id" ON "project_validations" ("project_id", "created_at", "id")');
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "project_validations"');
  }
}
