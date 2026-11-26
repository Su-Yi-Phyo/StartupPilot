import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateRoadmapPlans1796200000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE roadmap_milestones ADD COLUMN sort_order integer NOT NULL DEFAULT 0');
    await q.query(`CREATE TABLE roadmap_plans (project_id uuid PRIMARY KEY, plan jsonb NOT NULL, version integer NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT "FK_roadmap_plan_project" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT ON UPDATE NO ACTION)`);
  }
  async down(q: QueryRunner): Promise<void> { await q.query('DROP TABLE roadmap_plans'); await q.query('ALTER TABLE roadmap_milestones DROP COLUMN sort_order'); }
}
