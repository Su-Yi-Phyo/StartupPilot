import { MigrationInterface, QueryRunner } from 'typeorm';
export class AddEmailAndGoogleIdentity1796300000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE users ADD COLUMN email_verified_at timestamptz NULL, ADD COLUMN google_subject varchar(255) NULL, ADD COLUMN verification_hash varchar(64) NULL, ADD COLUMN verification_expires_at timestamptz NULL, ADD COLUMN verification_sent_at timestamptz NULL`);
    // Preserve existing prototype accounts; new accounts require confirmation.
    await q.query('UPDATE users SET email_verified_at = now()');
    await q.query('CREATE UNIQUE INDEX "UQ_users_google_subject" ON users(google_subject)');
  }
  async down(q: QueryRunner): Promise<void> { await q.query('DROP INDEX "UQ_users_google_subject"'); await q.query('ALTER TABLE users DROP COLUMN verification_sent_at, DROP COLUMN verification_expires_at, DROP COLUMN verification_hash, DROP COLUMN google_subject, DROP COLUMN email_verified_at'); }
}
