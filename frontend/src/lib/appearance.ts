import { useEffect, useState } from 'react';
export type Appearance = 'dark' | 'light' | 'system';
const key = 'startuppilot-appearance';
function read(): Appearance {
  try { const value = localStorage.getItem(key); return value === 'light' || value === 'system' ? value : 'dark'; }
  catch { return 'dark'; }
}
export function saveAppearance(value: Appearance) {
  let saved = true;
  try { localStorage.setItem(key, value); } catch { saved = false; }
  window.dispatchEvent(new CustomEvent('appearance-change', { detail: value }));
  return saved;
}
export function useAppearance() {
  const [appearance, setAppearance] = useState<Appearance>(read);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const changed = () => setSystemDark(media?.matches ?? true);
    const preference = (event: Event) => setAppearance((event as CustomEvent<Appearance>).detail);
    const storage = (event: StorageEvent) => { if (event.key === key || event.key === null) setAppearance(read()); };
    media?.addEventListener('change', changed);
    window.addEventListener('appearance-change', preference);
    window.addEventListener('storage', storage);
    return () => { media?.removeEventListener('change', changed); window.removeEventListener('appearance-change', preference); window.removeEventListener('storage', storage); };
  }, []);
  return { appearance, theme: appearance === 'system' ? systemDark ? 'dark' : 'light' : appearance };
}
