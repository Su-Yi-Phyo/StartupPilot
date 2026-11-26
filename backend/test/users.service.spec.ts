import { EmailService } from '../src/users/email.service';
import { VerificationService } from '../src/users/verification.service';
import { ConflictException, InternalServerErrorException, Logger } from '@nestjs/common';
import { QueryFailedError, Repository } from 'typeorm';
import { PasswordService } from '../src/users/password.service';
import { User } from '../src/users/user.entity';
import { UsersService } from '../src/users/users.service';

describe('Registration service errors', () => {
  const input = { name: 'Alex', email: 'alex@example.com', password: 'a-long-secure-password' };
  const users = { existsBy: jest.fn(), create: jest.fn(), save: jest.fn() };
  const passwords = { hash: jest.fn(), verify: jest.fn() };
  let service: UsersService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new UsersService(users as unknown as Repository<User>, passwords as PasswordService, { required: () => false } as EmailService, {} as VerificationService);
    users.existsBy.mockResolvedValue(false);
    users.create.mockImplementation(value => value);
    passwords.hash.mockResolvedValue('encoded-hash');
  });
  afterEach(() => jest.restoreAllMocks());

  it('rejects an existing email before hashing', async () => {
    users.existsBy.mockResolvedValue(true);
    await expect(service.register(input)).rejects.toBeInstanceOf(ConflictException);
    expect(passwords.hash).not.toHaveBeenCalled();
  });

  it('maps a concurrent email constraint violation to 409', async () => {
    users.save.mockRejectedValue(new QueryFailedError('INSERT', [],
      Object.assign(new Error('database detail'), { code: '23505', constraint: 'UQ_users_email' })));
    await expect(service.register(input)).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns a generic 500 and logs no credentials for unexpected failures', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    users.save.mockRejectedValue(new Error('sensitive internal detail'));
    await expect(service.register(input)).rejects.toEqual(new InternalServerErrorException('Unable to create account.'));
    expect(log).toHaveBeenCalledWith('User registration failed.');
  });
});
