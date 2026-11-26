import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateBusinessModelCanvas1795900000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE business_model_canvases (
      project_id uuid NOT NULL, sections jsonb NOT NULL, version integer NOT NULL DEFAULT 1,
      updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT "PK_business_model_canvases" PRIMARY KEY (project_id),
      CONSTRAINT "FK_canvas_project" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT)`);
  }
  async down(queryRunner: QueryRunner): Promise<void> { await queryRunner.query('DROP TABLE business_model_canvases'); }
}
