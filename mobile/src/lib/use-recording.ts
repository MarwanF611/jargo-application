import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { File } from 'expo-file-system';
import { useCallback } from 'react';

/** Speech needs little detail: mono and 16 kHz keeps a recording small (about 6 KB per second). */
const OPTIONS = { ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 48000 };

export type StartResult = 'started' | 'denied' | 'blocked' | 'error';

/**
 * Records the worker's voice. The microphone permission is asked the first time
 * someone taps the microphone, not when the screen opens.
 *  - 'denied': they said no, we may ask again
 *  - 'blocked': switched off in the phone's settings, we can only point them there
 */
export function useRecording() {
  const recorder = useAudioRecorder(OPTIONS);
  const state = useAudioRecorderState(recorder, 150);

  const start = useCallback(async (): Promise<StartResult> => {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) return permission.canAskAgain ? 'denied' : 'blocked';
      // iOS lowers the volume of the phone's own voice while recording is switched on, so only turn it on now.
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      return 'started';
    } catch {
      return 'error';
    }
  }, [recorder]);

  /** Stops and returns the file location, or null when nothing was recorded. */
  const stop = useCallback(async (): Promise<string | null> => {
    try {
      await recorder.stop();
    } catch {
      /* already stopped */
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    return recorder.uri ?? null;
  }, [recorder]);

  return { start, stop, isRecording: state.isRecording, millis: state.durationMillis };
}

/** The recording is only needed to be checked. Remove it from the phone right after. */
export function discardRecording(uri: string | null) {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    /* already gone */
  }
}
