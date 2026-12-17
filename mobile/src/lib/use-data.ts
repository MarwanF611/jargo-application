import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { readCache, readSavedCache, writeCache } from './cache';

/**
 * Loads data every time the screen comes into view (so progress is always fresh).
 * The last known answer is shown at once, also after a restart, while the fresh one loads.
 * `cacheKey` lets screens that use the same data (home and lessons) share it.
 */
export function useScreenData<T>(path: string, options?: { cacheKey?: string; onData?: (data: T) => void }) {
  const key = options?.cacheKey ?? path;
  const onData = options?.onData;
  const [data, setData] = useState<T | null>(() => readCache<T>(key));
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // After a restart the memory is empty: show the copy saved on the phone until the network answers.
  useEffect(() => {
    let active = true;
    if (readCache(key) === null) {
      readSavedCache<T>(key).then((saved) => {
        if (active && saved) setData((current) => current ?? saved);
      });
    }
    return () => {
      active = false;
    };
  }, [key]);

  const load = useCallback(async () => {
    try {
      const fresh = await api<T>(path);
      writeCache(key, fresh, true);
      setData(fresh);
      setError(null);
      onData?.(fresh);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Er ging iets mis.');
    }
  }, [path, key, onData]);

  useFocusEffect(
    useCallback(() => {
      // Another screen may have loaded newer data meanwhile.
      const cached = readCache<T>(key);
      if (cached) setData(cached);
      load();
    }, [load, key]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  return { data, error, refresh, refreshing, reload: load };
}
