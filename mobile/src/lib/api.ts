import Constants from 'expo-constants';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { rememberClips } from './speech';

/**
 * Base URL of the Jargo server. Set EXPO_PUBLIC_API_URL in mobile/.env for a fixed address.
 * Without it we guess: the computer running the Expo dev server, on port 3000
 * (or EXPO_PUBLIC_API_PORT when the web server runs on another port).
 */
function resolveBaseUrl() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, '');
  const port = process.env.EXPO_PUBLIC_API_PORT?.trim() || '3000';
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:${port}`;
  }
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${port}`;
}

export const API_URL = resolveBaseUrl();

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init?.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError('Geen internet. Probeer het opnieuw.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && authToken) onUnauthorized?.();
  if (!res.ok) throw new ApiError(data.error ?? 'Er ging iets mis. Probeer het opnieuw.', res.status);
  // Lessons and progress send pre-made voice clips along; speak() plays those when it can.
  if (data && typeof data === 'object' && 'audio' in data) rememberClips(data.audio);
  return data as T;
}

/** The phone's own calendar day, so "today" matches what the worker sees. */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type SpeechCheck = {
  heard: string;
  expected: string;
  passed: boolean;
  score: number;
  words: { word: string; ok: boolean }[];
  heardAnything: boolean;
};

/**
 * Send a recording to be checked against a word or sentence. The server looks up the
 * expected text itself. The recording is not stored anywhere.
 */
export async function checkSpeech(audioUri: string, wordId: string, target: 'word' | 'sentence'): Promise<SpeechCheck> {
  const form = new FormData();
  // expo-file-system's File is a real Blob that points at the recording; React Native's old { uri } objects no longer work in SDK 58.
  form.append('audio', new File(audioUri), 'opname.m4a');
  form.append('wordId', wordId);
  form.append('target', target);
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/worker/speech`, {
      method: 'POST',
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      body: form,
    });
  } catch {
    throw new ApiError('Geen internet. Probeer het opnieuw.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && authToken) onUnauthorized?.();
  if (!res.ok) throw new ApiError(data.error ?? 'Er ging iets mis. Probeer het opnieuw.', res.status);
  return data as SpeechCheck;
}
