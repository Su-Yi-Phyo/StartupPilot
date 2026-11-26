import { Check, Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('users')
@Index('UQ_users_email', ['email'], { unique: true })
@Index('UQ_users_google_subject', ['googleSubject'], { unique: true })
@Check('CHK_users_email_normalized', '"email" = lower(btrim("email"))')
@Check('CHK_users_verification_attempts', 'verification_attempts BETWEEN 0 AND 5')
export class User {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_users' })
  id!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 254 })
  email!: string;

  @Column({ name: 'password_hash', type: 'text', select: false })
  passwordHash!: string;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true }) emailVerifiedAt!: Date | null;
  @Column({ name: 'google_subject', type: 'varchar', length: 255, nullable: true, select: false }) googleSubject!: string | null;
  @Column({ name: 'verification_hash', type: 'varchar', length: 64, nullable: true, select: false }) verificationHash!: string | null;
  @Column({ name: 'verification_expires_at', type: 'timestamptz', nullable: true, select: false }) verificationExpiresAt!: Date | null;
  @Column({ name: 'verification_sent_at', type: 'timestamptz', nullable: true, select: false }) verificationSentAt!: Date | null;
  @Column({ name: 'verification_attempts', type: 'integer', default: 0, select: false }) verificationAttempts!: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
