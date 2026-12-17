import { Image } from 'expo-image';

import { api } from './api';
import type { LessonData } from './types';

/**
 * Gets a lesson ready before it is opened: its round and all its pictures.
 * Opening it then feels instant, and pictures don't pop in during the exercises.
 */

const FRESH_MS = 5 * 60 * 1000;
const pending = new Map<string, { at: number; promise: Promise<LessonData> }>();

export function preloadImages(urls: (string | null | undefined)[]) {
  const list = Array.from(new Set(urls.filter((u): u is string => !!u)));
  if (list.length) Image.prefetch(list, 'memory-disk').catch(() => {});
}

function lessonImages(d: LessonData) {
  return [...d.words, ...d.extra].map((w) => w.imageUrl);
}

/** Starts loading a lesson in the background (at most once every few minutes). */
export function prefetchLesson(id: string) {
  const current = pending.get(id);
  if (current && Date.now() - current.at < FRESH_MS) return;
  const promise = api<LessonData>(`/api/worker/lessons/${id}`);
  promise.then((d) => preloadImages(lessonImages(d))).catch(() => pending.delete(id));
  pending.set(id, { at: Date.now(), promise });
}

/**
 * The round for this lesson: the preloaded one if it is still fresh, otherwise a new one.
 * A preloaded round is used only once; the next round is planned with the updated rating.
 */
export async function loadLesson(id: string): Promise<LessonData> {
  const current = pending.get(id);
  pending.delete(id);
  if (current && Date.now() - current.at < FRESH_MS) {
    try {
      return await current.promise;
    } catch {
      // Fall through and try once more.
    }
  }
  const d = await api<LessonData>(`/api/worker/lessons/${id}`);
  preloadImages(lessonImages(d));
  return d;
}

/** Forget preloaded rounds, e.g. after practising (the rating changed). */
export function forgetPrefetched() {
  pending.clear();
}
