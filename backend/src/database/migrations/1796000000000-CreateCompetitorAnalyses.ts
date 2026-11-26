import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateCompetitorAnalyses1796000000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE competitor_analyses (
      id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES projects(id) ON DELETE RESTRICT,
      submitted_brief jsonb NOT NULL, result jsonb NOT NULL, model varchar(100) NOT NULL,
      prompt_version varchar(30) NOT NULL, processing_acknowledged_at timestamptz NOT NULL,
      version integer NOT NULL DEFAULT 1 CHECK (version >= 1), edited_at timestamptz NULL, created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query('CREATE INDEX "IDX_competitors_project_created" ON competitor_analyses(project_id, created_at, id)');
  }
  async down(q: QueryRunner): Promise<void> { await q.query('DROP TABLE competitor_analyses'); }
}
