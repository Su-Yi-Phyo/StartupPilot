import { EmailService } from './email.service';
import { VerificationService } from './verification.service';
import { BadRequestException, ConflictException, HttpException, Injectable, InternalServerErrorException, Logger, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { QueryFailedError, Repository } from 'typeorm';
import { PasswordService } from './password.service';
import { RegisteredUserDto, RegisterDto } from './register.dto';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwords: PasswordService,
    private readonly mail: EmailService, private readonly verification: VerificationService,
  ) {}

  findForAuthentication(email: string): Promise<User | null> {
    return this.users.createQueryBuilder('user').addSelect('user.passwordHash')
      .where('user.email = :email', { email }).getOne();
  }

  findById(id: string): Promise<User | null> {
    return this.users.createQueryBuilder('user').addSelect('user.googleSubject').where('user.id = :id', { id }).getOne();
  }

  async updateProfile(id: string, name: string): Promise<RegisteredUserDto> {
    try {
      const result = await this.users.update({ id }, { name });
      if (!result.affected) throw new UnauthorizedException('Invalid or expired access token.');
      const user = await this.findById(id);
      if (!user) throw new UnauthorizedException('Invalid or expired access token.');
      return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
    } catch (error) { this.accountFailure(error); }
  }

  async changePassword(id: string, currentPassword: string, newPassword: string): Promise<void> {
    try {
      const user = await this.users.createQueryBuilder('user').addSelect('user.passwordHash')
        .where('user.id = :id', { id }).getOne();
      if (!user) throw new UnauthorizedException('Invalid or expired access token.');
      if (!await this.passwords.verify(currentPassword, user.passwordHash)) {
        throw new BadRequestException('Current password is incorrect.');
      }
      if (currentPassword === newPassword) throw new BadRequestException('Choose a different new password.');
      const passwordHash = await this.passwords.hash(newPassword);
      // Compare the old hash so concurrent password changes cannot overwrite each other.
      const updated = await this.users.update({ id, passwordHash: user.passwordHash }, { passwordHash });
      if (!updated.affected) throw new ConflictException('Your password changed during this request. Please try again with your current password.');
    } catch (error) { this.accountFailure(error); }
  }

  private accountFailure(error: unknown): never {
    if (error instanceof HttpException) throw error;
    this.logger.error('Account update failed.');
    throw new InternalServerErrorException('Unable to update your account right now.');
  }

  async register(input: RegisterDto): Promise<RegisteredUserDto> {
    try {
      if (await this.users.existsBy({ email: input.email })) {
        throw new ConflictException('Email is already registered.');
      }
      if (this.mail.required()) this.mail.ensureConfigured();
      const user = this.users.create({
        emailVerifiedAt: this.mail.required() ? null : new Date(),
        id: randomUUID(),
        name: input.name,
        email: input.email,
        passwordHash: await this.passwords.hash(input.password),
      });
      const saved = await this.users.save(user);
      const sent = saved.emailVerifiedAt ? true : await this.verification.issue(saved);
      return { id: saved.id, name: saved.name, email: saved.email, createdAt: saved.createdAt, ...(!saved.emailVerifiedAt ? { verificationRequired: true, verificationEmailSent: sent } : {}) };
    } catch (error) {
      if (error instanceof ConflictException || (
        error instanceof QueryFailedError &&
        error.driverError.code === '23505' && error.driverError.constraint === 'UQ_users_email'
      )) {
        throw new ConflictException('Email is already registered.');
      }
      if (error instanceof HttpException) throw error;
      this.logger.error('User registration failed.');
      throw new InternalServerErrorException('Unable to create account.');
    }
  }
}
