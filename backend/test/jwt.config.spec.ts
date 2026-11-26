import { ConfigService } from '@nestjs/config';
import { jwtOptions } from '../src/auth/jwt.config';

describe('JWT configuration', () => {
  it.each([undefined, '', 'short', ' '.repeat(64)])('rejects a missing or weak secret', secret => {
    expect(() => jwtOptions(new ConfigService({ JWT_SECRET: secret }))).toThrow('JWT_SECRET');
  });
  it('requires one-hour HS256 tokens with the expected issuer and audience', () => {
    const options = jwtOptions(new ConfigService({ JWT_SECRET: 'test-only-secret-'.repeat(4) }));
    expect(options.signOptions).toMatchObject({ expiresIn: 3600, algorithm: 'HS256' });
    expect(options.verifyOptions).toEqual({ algorithms: ['HS256'], issuer: 'startuppilot', audience: 'startuppilot-api' });
  });
});
