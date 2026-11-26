import { scrypt } from 'node:crypto';
import { PasswordService } from '../src/users/password.service';

describe('Password hashing', () => {
  it('uses unique salts and stores parameters that reproduce the key', async () => {
    const passwords = new PasswordService();
    const password = '  a password with spaces  ';
    const first = await passwords.hash(password);
    const second = await passwords.hash(password);
    expect(first).not.toBe(second);
    const [algorithm, N, r, p, salt, hash] = first.split('$');
    expect(algorithm).toBe('scrypt');
    expect(salt).toMatch(/^[a-f0-9]{32}$/);
    expect(hash).toMatch(/^[a-f0-9]{128}$/);
    const derived = await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, Buffer.from(salt, 'hex'), 64,
        { N: Number(N), r: Number(r), p: Number(p), maxmem: 256 * 1024 * 1024 },
        (error, key) => error ? reject(error) : resolve(key));
    });
    expect(derived.toString('hex')).toBe(hash);
    expect(first).not.toContain(password);
    await expect(passwords.verify(password, first)).resolves.toBe(true);
    await expect(passwords.verify(password.trim(), first)).resolves.toBe(false);
  }, 20000);

  it.each(['', 'plaintext', 'scrypt$2$8$1$bad$bad', `scrypt$131072$8$1$${'0'.repeat(32)}$00`])(
    'rejects malformed stored hashes safely: %s', async encoded => {
      await expect(new PasswordService().verify('a-long-secure-password', encoded)).resolves.toBe(false);
    });
});
