import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddMilestoneStartDate1796400000000 implements MigrationInterface {
 async up(q: QueryRunner): Promise<void> {
  await q.query('ALTER TABLE roadmap_milestones ADD COLUMN start_date date NULL');
  await q.query('ALTER TABLE roadmap_milestones ADD CONSTRAINT "CHK_milestone_schedule" CHECK (start_date IS NULL OR target_date IS NULL OR start_date <= target_date)');
 }
 async down(q: QueryRunner): Promise<void> {
  await q.query('ALTER TABLE roadmap_milestones DROP CONSTRAINT "CHK_milestone_schedule"');
  await q.query('ALTER TABLE roadmap_milestones DROP COLUMN start_date');
 }
}
