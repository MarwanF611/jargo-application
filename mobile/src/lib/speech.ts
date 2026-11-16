import * as Speech from 'expo-speech';
import { storage } from './storage';

/** Reads Dutch out loud. Slow by default: these are beginners. */
let rate = 0.8;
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

export function speak(text: string, options?: { onDone?: () => void; slower?: boolean }) {
  Speech.stop();
  Speech.speak(text, {
    language: 'nl-NL',
    rate: options?.slower ? rate * 0.75 : rate,
    onDone: options?.onDone,
    onStopped: options?.onDone,
    onError: options?.onDone,
  });
}

export function stopSpeaking() {
  Speech.stop();
}
