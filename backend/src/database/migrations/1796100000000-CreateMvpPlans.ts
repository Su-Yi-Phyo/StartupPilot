import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateMvpPlans1796100000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> { await q.query(`CREATE TABLE mvp_plans (project_id uuid PRIMARY KEY, plan jsonb NOT NULL, version integer NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT "FK_mvp_plan_project" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT ON UPDATE NO ACTION)`); }
  async down(q: QueryRunner): Promise<void> { await q.query('DROP TABLE mvp_plans'); }
}
