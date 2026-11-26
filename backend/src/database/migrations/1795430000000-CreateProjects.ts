import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProjects1795430000000 implements MigrationInterface {
  name = 'CreateProjects1795430000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "projects" (
      "id" uuid NOT NULL,
      "owner_id" uuid NOT NULL,
      "title" varchar(150) NOT NULL,
      "idea_description" varchar(5000) NOT NULL,
      "problem_statement" varchar(3000),
      "target_customers" varchar(2000),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_projects" PRIMARY KEY ("id"),
      CONSTRAINT "FK_projects_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
    )`);
    await queryRunner.query('CREATE INDEX "IDX_projects_owner_created_id" ON "projects" ("owner_id", "created_at", "id")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "projects"');
  }
}
