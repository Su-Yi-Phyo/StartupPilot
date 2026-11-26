import { validateEnvironment } from '../src/database/environment';

describe('Environment configuration', () => {
  it('requires a database password', () => {
    expect(() => validateEnvironment({})).toThrow('Set DB_PASSWORD');
  });
  it('rejects invalid ports', () => {
    for (const port of ['invalid', 0, 65536, 1.5]) {
      expect(() => validateEnvironment({ DB_PASSWORD: 'test', DB_PORT: port })).toThrow('DB_PORT');
    }
  });
  it('accepts Compose credentials and uses default ports', () => {
    expect(validateEnvironment({ POSTGRES_PASSWORD: 'test' })).toMatchObject({ PORT: 3000, DB_PORT: 5432 });
  });
});
