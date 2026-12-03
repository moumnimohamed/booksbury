import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * Decodes one time window of an audio file (m4a, mp3, aac, wav…) into a
 * 16 kHz mono 16-bit WAV file, the input whisper.rn expects.
 *
 * Only a window is decoded at a time, so a 20 hour book never has to fit in
 * memory: 5 minutes of output is about 9.6 MB.
 */
type AudioWindowNative = {
  decodeToWavAsync(inputUri: string, startSec: number, durationSec: number, outputUri: string): Promise<DecodedWindow>;
  getDurationAsync(inputUri: string): Promise<number>;
};

export type DecodedWindow = {
  /** Seconds of audio actually written. Shorter than asked at the end of the file. */
  durationSec: number;
};

const native = Platform.OS === 'web' ? null : requireOptionalNativeModule<AudioWindowNative>('AudioWindow');

/** `false` in Expo Go, on web, or before the app is rebuilt with this module. */
export const isAudioWindowAvailable = native !== null;

function requireNative(): AudioWindowNative {
  if (!native) throw new Error('Speech-to-text needs a development build of the app.');
  return native;
}

export function decodeToWav(
  inputUri: string,
  startSec: number,
  durationSec: number,
  outputUri: string,
): Promise<DecodedWindow> {
  return requireNative().decodeToWavAsync(inputUri, startSec, durationSec, outputUri);
}

/** Length of an audio file in seconds. */
export function getAudioDuration(inputUri: string): Promise<number> {
  return requireNative().getDurationAsync(inputUri);
}
