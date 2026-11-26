import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

@Injectable()
export class PasswordService {
  async verify(password: string, encoded: string): Promise<boolean> {
    const parts = encoded.split('$');
    const [algorithm, N, r, p, salt, hash] = parts;
    if (parts.length !== 6 || algorithm !== 'scrypt' || N !== '131072' || r !== '8' || p !== '1' ||
      !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hash)) return false;
    const key = await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, Buffer.from(salt, 'hex'), 64,
        { N: Number(N), r: Number(r), p: Number(p), maxmem: 256 * 1024 * 1024 },
        (error, derivedKey) => error ? reject(error) : resolve(derivedKey));
    });
    return timingSafeEqual(key, Buffer.from(hash, 'hex'));
  }

  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const N = 131072;
    const r = 8;
    const p = 1;
    const key = await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, 64, { N, r, p, maxmem: 256 * 1024 * 1024 }, (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      });
    });
    return ['scrypt', N, r, p, salt.toString('hex'), key.toString('hex')].join('$');
  }
}
