import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddRiceCriteria1796500000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> { await queryRunner.query('ALTER TABLE mvp_features ADD COLUMN rice jsonb NULL'); }
  async down(queryRunner: QueryRunner): Promise<void> { await queryRunner.query('ALTER TABLE mvp_features DROP COLUMN rice'); }
}
