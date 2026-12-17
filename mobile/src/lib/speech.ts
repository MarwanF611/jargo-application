import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { API_URL } from './api';
import { storage } from './storage';

/**
 * Reads Dutch out loud.
 *  - When the server sent a pre-made voice clip for the text (a real or generated
 *    Flemish voice), that clip is played.
 *  - Otherwise, or when the clip can't load, the phone's own voice reads it.
 * Slow by default: these are beginners.
 */
const DEFAULT_RATE = 0.8;
let rate = DEFAULT_RATE;
storage.get('speech-rate').then((v) => {
  if (v) rate = Number(v) || rate;
});

export function setSpeechRate(value: number) {
  rate = value;
  storage.set('speech-rate', String(value));
}
export function getSpeechRate() {
  return rate;
}

/** Same rules as audioKey() on the server: case, spacing and closing punctuation don't matter. */
function clipKey(text: string) {
  return text
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?…]+$/u, '')
    .trim()
    .toLowerCase();
}

const clips = new Map<string, string>();

/** A clip on "localhost" or "0.0.0.0" means the server's own address: use the one the app talks to. */
function reachable(url: string) {
  try {
    const u = new URL(url);
    if (!/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(u.hostname)) return url;
    const api = new URL(API_URL);
    u.protocol = api.protocol;
    u.host = api.host;
    return u.toString();
  } catch {
    return url;
  }
}

/** Remembers the clips the server sent along ({ key: url }). Called for every API answer. */
export function rememberClips(audio: unknown) {
  if (!audio || typeof audio !== 'object') return;
  for (const [key, url] of Object.entries(audio as Record<string, unknown>)) {
    if (typeof url === 'string' && /^https?:\/\//.test(url)) clips.set(key, reachable(url));
  }
}

let player: AudioPlayer | null = null;
let audioModeSet = false;
let playId = 0;
/** onDone of the clip that is playing: also called when it is stopped, like the phone's voice does. */
let clipDone: (() => void) | null = null;

function stopClip() {
  playId++;
  const p = player;
  player = null;
  const done = clipDone;
  clipDone = null;
  done?.();
  if (!p) return;
  try {
    p.pause();
    p.remove();
  } catch {
    /* already gone */
  }
}

function speakWithPhone(text: string, options?: { onDone?: () => void; slower?: boolean }) {
  Speech.speak(text, {
    language: 'nl-NL',
    rate: options?.slower ? rate * 0.75 : rate,
    onDone: options?.onDone,
    onStopped: options?.onDone,
    onError: options?.onDone,
  });
}

/** Plays a clip; falls back to the phone's voice when it does not start within a few seconds. */
async function playClip(url: string, text: string, options?: { onDone?: () => void; slower?: boolean }) {
  const id = playId;
  if (!audioModeSet) {
    // Also play with the ringer switch on silent, like the phone's own voice does.
    await setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
    audioModeSet = true;
  }
  if (id !== playId) return; // something else started meanwhile

  let p: AudioPlayer;
  try {
    p = createAudioPlayer(url);
  } catch {
    speakWithPhone(text, options);
    return;
  }
  player = p;
  clipDone = options?.onDone ?? null;
  // A human voice is already slower than the phone's robot voice at 0.8, so the speed
  // setting is applied relative to that default.
  const speed = Math.min(1.5, Math.max(0.5, (rate / DEFAULT_RATE) * (options?.slower ? 0.75 : 1)));
  const fallback = setTimeout(() => {
    if (id !== playId || p.isLoaded) return;
    clipDone = null; // the phone's voice takes over and calls onDone itself
    stopClip();
    speakWithPhone(text, options);
  }, 3000);
  p.addListener('playbackStatusUpdate', (status) => {
    if (id !== playId) return;
    if (status.didJustFinish) {
      clearTimeout(fallback);
      stopClip(); // calls onDone
    }
  });
  try {
    if (speed !== 1) p.setPlaybackRate(speed, 'high');
    p.play();
  } catch {
    clearTimeout(fallback);
    clipDone = null;
    stopClip();
    speakWithPhone(text, options);
  }
}

export function speak(text: string, options?: { onDone?: () => void; slower?: boolean }) {
  Speech.stop();
  stopClip();
  const url = clips.get(clipKey(text));
  if (url) void playClip(url, text, options);
  else speakWithPhone(text, options);
}

export function stopSpeaking() {
  Speech.stop();
  stopClip();
}
