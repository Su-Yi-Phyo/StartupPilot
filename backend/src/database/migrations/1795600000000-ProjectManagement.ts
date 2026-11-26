import { MigrationInterface, QueryRunner } from 'typeorm';

export class ProjectManagement1795600000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE projects
      ADD COLUMN status varchar(20) NOT NULL DEFAULT 'draft',
      ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
      ADD COLUMN deleted_at timestamptz NULL,
      ADD CONSTRAINT "CHK_projects_status" CHECK (status IN ('draft', 'in_progress', 'completed'))`);
    await queryRunner.query('UPDATE projects SET updated_at = created_at');
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE projects DROP CONSTRAINT "CHK_projects_status", DROP COLUMN deleted_at, DROP COLUMN updated_at, DROP COLUMN status');
  }
}
