import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { User } from './user.entity';
import { EmailService } from './email.service';
@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);
  constructor(@InjectRepository(User) private readonly users: Repository<User>, private readonly mail: EmailService, private readonly config: ConfigService) {}
  private hash(email: string, code: string) { return createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET')).update(`email-verification\0${email}\0${code}`).digest('hex'); }
  async issue(user: User): Promise<boolean> {
    if (user.emailVerifiedAt) return true;
    const token = randomInt(0, 1000000).toString().padStart(6, '0'), now = new Date();
    const result = await this.users.createQueryBuilder().update().set({ verificationHash: this.hash(user.email, token), verificationExpiresAt: new Date(now.getTime() + 600000), verificationSentAt: now, verificationAttempts: 0 }).where('id = :id AND email_verified_at IS NULL AND (verification_sent_at IS NULL OR verification_sent_at < :cutoff)', { id: user.id, cutoff: new Date(now.getTime() - 60000) }).execute();
    if (!result.affected) return true;
    try { await this.mail.verification(user.email, token); return true; } catch { this.logger.warn('Confirmation email delivery failed.'); return false; }
  }
  async resend(email: string) {
    this.mail.ensureConfigured();
    const user = await this.users.findOneBy({ email });
    if (user && !user.emailVerifiedAt) await this.issue(user);
    return { message: 'If an account needs confirmation, we will attempt to send a new email. Please check your inbox and spam folder. Requests are limited to once per minute.' };
  }
  async confirm(email: string, code: string) {
    const confirmed = await this.users.manager.transaction(async manager => {
      const users = manager.getRepository(User);
      const user = await users.createQueryBuilder('user').addSelect(['user.verificationHash', 'user.verificationExpiresAt', 'user.verificationAttempts']).where('user.email = :email', { email }).setLock('pessimistic_write').getOne();
      const now = new Date();
      if (!user || user.emailVerifiedAt || !user.verificationHash || !user.verificationExpiresAt || user.verificationExpiresAt <= now || user.verificationAttempts >= 5) return false;
      const expected = Buffer.from(this.hash(email, code), 'hex'), actual = Buffer.from(user.verificationHash, 'hex');
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        const attempts = user.verificationAttempts + 1;
        await users.update({ id: user.id }, { verificationAttempts: attempts, ...(attempts >= 5 ? { verificationHash: null, verificationExpiresAt: null } : {}) });
        return false;
      }
      await users.update({ id: user.id }, { emailVerifiedAt: now, verificationHash: null, verificationExpiresAt: null, verificationAttempts: 0 });
      return true;
    });
    if (!confirmed) throw new BadRequestException('This code is invalid, expired, or no longer available. Request a new code if needed.');
    return { message: 'Email confirmed. You can now sign in.' };
  }
}
