import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateMvpFeatures1795700000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE mvp_features (
      id uuid NOT NULL, project_id uuid NOT NULL, title varchar(150) NOT NULL, description varchar(2000) NULL,
      priority varchar(20) NOT NULL DEFAULT 'must_have', status varchar(20) NOT NULL DEFAULT 'todo',
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_mvp_features" PRIMARY KEY (id),
      CONSTRAINT "FK_mvp_project" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT,
      CONSTRAINT "CHK_mvp_priority" CHECK (priority IN ('must_have', 'should_have', 'could_have')),
      CONSTRAINT "CHK_mvp_status" CHECK (status IN ('todo', 'in_progress', 'done')))`);
    await queryRunner.query('CREATE INDEX "IDX_mvp_project_created" ON mvp_features (project_id, created_at, id)');
  }
  async down(queryRunner: QueryRunner): Promise<void> { await queryRunner.query('DROP TABLE mvp_features'); }
}
