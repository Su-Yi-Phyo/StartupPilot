import { MigrationInterface, QueryRunner } from 'typeorm';
export class EmailVerificationCodes1796600000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE users ADD COLUMN verification_attempts integer NOT NULL DEFAULT 0, ADD CONSTRAINT "CHK_users_verification_attempts" CHECK (verification_attempts BETWEEN 0 AND 5)');
    // Retire old link tokens. Unverified users can request a new email code.
    await queryRunner.query('UPDATE users SET verification_hash = NULL, verification_expires_at = NULL, verification_sent_at = NULL WHERE email_verified_at IS NULL');
  }
  async down(queryRunner: QueryRunner): Promise<void> { await queryRunner.query('ALTER TABLE users DROP CONSTRAINT "CHK_users_verification_attempts", DROP COLUMN verification_attempts'); }
}
