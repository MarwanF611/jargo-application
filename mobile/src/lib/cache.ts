import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Small cache for API answers, so screens can show the last known data at once
 * (also right after the app starts) while fresh data loads in the background.
 * Kept in memory, and on disk for screens that ask for it.
 */

type Entry = { data: unknown; at: number };
const memory = new Map<string, Entry>();
const PREFIX = 'jargo-cache-';

function fileFor(key: string) {
  return new File(Paths.cache, `${PREFIX}${key.replace(/[^a-z0-9]+/gi, '_')}.json`);
}

export function readCache<T>(key: string, maxAgeMs = Infinity): T | null {
  const entry = memory.get(key);
  if (!entry || Date.now() - entry.at > maxAgeMs) return null;
  return entry.data as T;
}

export function writeCache(key: string, data: unknown, persist = false) {
  const entry = { data, at: Date.now() };
  memory.set(key, entry);
  if (!persist) return;
  const text = JSON.stringify(entry);
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(PREFIX + key, text);
    else fileFor(key).write(text).catch(() => {});
  } catch {}
}

export function takeCache<T>(key: string, maxAgeMs: number): T | null {
  const value = readCache<T>(key, maxAgeMs);
  memory.delete(key);
  return value;
}

/** The copy saved on the phone, from an earlier time the app was open. */
export async function readSavedCache<T>(key: string): Promise<T | null> {
  try {
    const text =
      Platform.OS === 'web'
        ? globalThis.localStorage?.getItem(PREFIX + key)
        : fileFor(key).exists
          ? await fileFor(key).text()
          : null;
    if (!text) return null;
    const entry = JSON.parse(text) as Entry;
    if (!memory.has(key)) memory.set(key, entry);
    return entry.data as T;
  } catch {
    return null;
  }
}

/** Forget everything, e.g. when someone else logs in on this phone. */
export function clearCache() {
  const keys = Array.from(memory.keys());
  memory.clear();
  for (const key of keys) {
    try {
      if (Platform.OS === 'web') globalThis.localStorage?.removeItem(PREFIX + key);
      else if (fileFor(key).exists) fileFor(key).delete();
    } catch {}
  }
  // Saved copies that were never loaded into memory this time.
  if (Platform.OS === 'web') {
    try {
      const ls = globalThis.localStorage;
      if (ls) for (const k of Object.keys(ls)) if (k.startsWith(PREFIX)) ls.removeItem(k);
    } catch {}
  } else {
    try {
      for (const item of Paths.cache.list()) {
        if (item instanceof File && item.name.startsWith(PREFIX)) item.delete();
      }
    } catch {}
  }
}
