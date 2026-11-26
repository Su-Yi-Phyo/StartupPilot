import { DefaultNamingStrategy, MigrationInterface, QueryRunner } from 'typeorm';
export class CreateRoadmap1795800000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE roadmap_milestones (
      id uuid NOT NULL, project_id uuid NOT NULL, title varchar(150) NOT NULL, description varchar(2000) NULL,
      target_date date NULL, status varchar(20) NOT NULL DEFAULT 'todo',
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_roadmap_milestones" PRIMARY KEY (id),
      CONSTRAINT "FK_roadmap_project" FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE RESTRICT,
      CONSTRAINT "CHK_roadmap_status" CHECK (status IN ('todo', 'in_progress', 'done')))`);
    await queryRunner.query('CREATE INDEX "IDX_roadmap_project_date" ON roadmap_milestones (project_id, target_date, id)');
    const naming = new DefaultNamingStrategy();
    const table = 'roadmap_milestone_features';
    await queryRunner.query(`CREATE TABLE ${table} (milestone_id uuid NOT NULL, feature_id uuid NOT NULL,
      CONSTRAINT "${naming.primaryKeyName(table, ['milestone_id', 'feature_id'])}" PRIMARY KEY (milestone_id, feature_id),
      CONSTRAINT "FK_roadmap_link_milestone" FOREIGN KEY (milestone_id) REFERENCES roadmap_milestones(id) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "FK_roadmap_link_feature" FOREIGN KEY (feature_id) REFERENCES mvp_features(id) ON DELETE CASCADE ON UPDATE CASCADE)`);
    for (const column of ['milestone_id', 'feature_id']) await queryRunner.query(`CREATE INDEX "${naming.indexName(table, [column])}" ON ${table} (${column})`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE roadmap_milestone_features');
    await queryRunner.query('DROP TABLE roadmap_milestones');
  }
}
