import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateAssumptionValidations1796700000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`CREATE TABLE assumption_validations (
      id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
      source_evaluation_id uuid NOT NULL REFERENCES project_validations(id) ON DELETE RESTRICT,
      source_assumption_index integer NOT NULL CHECK (source_assumption_index >= 0),
      assumption_text text NOT NULL, testing_method text NOT NULL DEFAULT '',
      status varchar(20) NOT NULL DEFAULT 'untested' CHECK (status IN ('untested','testing','supported','contradicted')),
      evidence_findings text NOT NULL DEFAULT '', version integer NOT NULL DEFAULT 1 CHECK (version > 0),
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE(source_evaluation_id, source_assumption_index),
      CHECK (length(testing_method) <= 2000 AND length(evidence_findings) <= 10000),
      CHECK (status = 'untested' OR length(btrim(testing_method)) > 0),
      CHECK (status NOT IN ('supported','contradicted') OR length(btrim(evidence_findings)) > 0))`);
    await runner.query('CREATE INDEX IDX_assumptions_project_created ON assumption_validations(project_id, created_at DESC, id DESC)');
  }
  async down(runner: QueryRunner): Promise<void> { await runner.query('DROP TABLE assumption_validations'); }
}
