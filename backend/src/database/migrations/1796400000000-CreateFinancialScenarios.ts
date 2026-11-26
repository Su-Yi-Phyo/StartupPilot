import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateFinancialScenarios1796400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE financial_scenarios (
      project_id uuid PRIMARY KEY REFERENCES projects(id) ON DELETE RESTRICT,
      assumptions jsonb NOT NULL, version integer NOT NULL DEFAULT 1 CHECK (version > 0),
      updated_at timestamptz NOT NULL DEFAULT now())`);
  }
  async down(queryRunner: QueryRunner): Promise<void> { await queryRunner.query('DROP TABLE financial_scenarios'); }
}
