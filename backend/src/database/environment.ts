export function validateEnvironment(env: Record<string, unknown>) {
  const result = { ...env };
  for (const [key, fallback] of [['PORT', 3000], ['DB_PORT', 5432]] as const) {
    const port = Number(env[key] ?? fallback);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`${key} must be a valid port.`);
    }
    result[key] = port;
  }
  const password = env.DB_PASSWORD ?? env.POSTGRES_PASSWORD;
  if (typeof password !== 'string' || password.trim() === '') {
    throw new Error('Set DB_PASSWORD or POSTGRES_PASSWORD in the environment.');
  }
  return result;
}
