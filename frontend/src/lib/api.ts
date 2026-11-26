export async function apiGet<T>(path: string): Promise<T> {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('API paths must start with a single slash.');
  }
  const response = await fetch(`/api${path}`, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`API request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}
