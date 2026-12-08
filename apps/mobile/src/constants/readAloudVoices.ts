import type { AppLanguage } from '@/utils/appLanguage';

/**
 * A voice model for the sherpa-onnx engine. `id` is the name of its archive
 * (without `.tar.bz2`) on the `tts-models` release of k2-fsa/sherpa-onnx on
 * GitHub, which is where the model downloader fetches it from.
 */
export type VoiceModel = {
  id: string;
  engine: 'kokoro' | 'vits';
  /** Download size, shown before the download starts. */
  sizeMb: number;
};

/**
 * One model per language. Kokoro (Apache 2.0) sounds the most natural but
 * only phonemizes English and Chinese in sherpa-onnx, so French and Arabic
 * use Piper voices. The French Piper voice is trained on the same SIWIS
 * recordings as Kokoro's only French voice. The int8 builds are about a third
 * of the size of the full ones and run faster on phones.
 */
export const VOICE_MODELS: Record<AppLanguage, VoiceModel> = {
  en: { id: 'kokoro-int8-multi-lang-v1_0', engine: 'kokoro', sizeMb: 132 },
  fr: { id: 'vits-piper-fr_FR-siwis-medium-int8', engine: 'vits', sizeMb: 21 },
  ar: { id: 'vits-piper-ar_JO-kareem-medium-int8', engine: 'vits', sizeMb: 21 },
};

/**
 * English voices of Kokoro v1.0. `speakerId` is the voice's index in the
 * model's voices.bin (sorted by name: af_bella 2, af_heart 3, am_michael 16,
 * bf_emma 21, bm_george 26). `accent` and `gender` are translated labels.
 */
export const ENGLISH_VOICES = [
  { key: 'heart', name: 'Heart', speakerId: 3, accent: 'us', gender: 'female' },
  { key: 'bella', name: 'Bella', speakerId: 2, accent: 'us', gender: 'female' },
  { key: 'michael', name: 'Michael', speakerId: 16, accent: 'us', gender: 'male' },
  { key: 'emma', name: 'Emma', speakerId: 21, accent: 'gb', gender: 'female' },
  { key: 'george', name: 'George', speakerId: 26, accent: 'gb', gender: 'male' },
] as const;

export type EnglishVoiceKey = (typeof ENGLISH_VOICES)[number]['key'];

export const DEFAULT_ENGLISH_VOICE: EnglishVoiceKey = 'heart';

export const isEnglishVoiceKey = (value: unknown): value is EnglishVoiceKey => ENGLISH_VOICES.some((voice) => voice.key === value);

/** Speaker to use for a language. Piper voices have a single speaker. */
export const speakerIdFor = (language: AppLanguage, englishVoice: EnglishVoiceKey): number => {
  if (language !== 'en') return 0;
  return ENGLISH_VOICES.find((voice) => voice.key === englishVoice)?.speakerId ?? ENGLISH_VOICES[0].speakerId;
};

/** Speeds offered by the read-aloud player. The voice itself speaks at 1x: the player speeds it up. */
export const READ_ALOUD_RATES = [0.8, 1, 1.2, 1.5, 1.8] as const;
export type ReadAloudRate = (typeof READ_ALOUD_RATES)[number];
