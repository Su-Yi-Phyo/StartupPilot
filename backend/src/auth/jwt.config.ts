import { ConfigService } from '@nestjs/config';
import { JwtModuleOptions } from '@nestjs/jwt';

export const ACCESS_TOKEN_SECONDS = 3600;

export function jwtOptions(config: ConfigService): JwtModuleOptions {
  const secret = config.get<string>('JWT_SECRET');
  if (typeof secret !== 'string' || secret.trim().length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }
  return {
    secret,
    signOptions: { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_SECONDS, issuer: 'startuppilot', audience: 'startuppilot-api' },
    verifyOptions: { algorithms: ['HS256'], issuer: 'startuppilot', audience: 'startuppilot-api' },
  };
}
