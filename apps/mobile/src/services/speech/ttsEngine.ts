import { Directory, File, Paths } from 'expo-file-system';
import { Platform, TurboModuleRegistry } from 'react-native';
import type { Progress } from 'react-native-sherpa-onnx/download';
import type { TtsEngine } from 'react-native-sherpa-onnx/tts';

import { VOICE_MODELS, type VoiceModel } from '@/constants/readAloudVoices';
import { i18n } from '@/i18n/i18n';
import type { AppLanguage } from '@/utils/appLanguage';

/**
 * On-device text-to-speech with sherpa-onnx: Kokoro for English, Piper for
 * French and Arabic (see `VOICE_MODELS`). Nothing is sent to a server: the
 * text stays on the phone. The only network use is the one-time voice
 * download from GitHub.
 *
 * One engine is loaded at a time (Kokoro takes about 300 MB of memory once
 * loaded), and calls are queued: the native engine runs one generation at a
 * time.
 */
const CLIPS_DIRECTORY = 'read-aloud';

/** Two threads keep the phone responsive while making speech ahead of the listener. */
const NUM_THREADS = 2;

export type VoiceDownloadProgress = { ratio: number; phase: 'downloading' | 'extracting' };

/**
 * The engine needs native code: not available on the web, in Expo Go, or in
 * a development build made before sherpa-onnx was added. Its modules look up
 * their native side when imported and throw when it is missing, so they are
 * only imported once it is known to be there.
 */
export const isTtsAvailable = Platform.OS !== 'web' && TurboModuleRegistry.get('SherpaOnnx') !== null && TurboModuleRegistry.get('ReactNativeFs') !== null;

type Sherpa = {
  tts: typeof import('react-native-sherpa-onnx/tts');
  download: typeof import('react-native-sherpa-onnx/download');
};

let sherpa: Promise<Sherpa> | null = null;

const loadSherpa = (): Promise<Sherpa> => {
  if (!isTtsAvailable) return Promise.reject(new Error(i18n.t('errors.readAloudNeedsBuild')));
  sherpa ??= Promise.all([import('react-native-sherpa-onnx/tts'), import('react-native-sherpa-onnx/download')]).then(([tts, download]) => ({ tts, download }));
  return sherpa;
};

let loaded: { modelId: string; engine: TtsEngine } | null = null;
let loading: Promise<TtsEngine> | null = null;
let queue: Promise<unknown> = Promise.resolve();

const toProgress = (progress: Progress): VoiceDownloadProgress => ({
  ratio: progress.totalBytes > 0 ? progress.bytesProcessed / progress.totalBytes : progress.percent / 100,
  phase: progress.phase === 'downloading' ? 'downloading' : 'extracting',
});

/** Runs native calls one after the other, even when callers do not wait for each other. */
const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
};

const clipsDirectory = (): Directory => {
  const directory = new Directory(Paths.cache, CLIPS_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
};

/** sherpa-onnx wants a plain path, expo-file-system gives `file://` addresses. */
const toPath = (uri: string): string => decodeURIComponent(uri.replace(/^file:\/\//, ''));

const loadEngine = async (model: VoiceModel, onProgress?: (progress: VoiceDownloadProgress) => void, signal?: AbortSignal): Promise<TtsEngine> => {
  if (loaded?.modelId === model.id) return loaded.engine;
  if (loading) return loading;
  loading = (async () => {
    const { tts, download } = await loadSherpa();
    const { localPath } = await download.ensureModel(download.ModelCategory.Tts, model.id, {
      onProgress: onProgress ? (progress) => onProgress(toProgress(progress)) : undefined,
      signal,
      deleteArchiveAfterExtract: true,
    });
    const previous = loaded;
    loaded = null;
    await previous?.engine.destroy();
    const engine = await tts.createTTS({ modelPath: { type: 'file', path: localPath }, modelType: model.engine, numThreads: NUM_THREADS });
    loaded = { modelId: model.id, engine };
    return engine;
  })();
  try {
    return await loading;
  } finally {
    loading = null;
  }
};

export const ttsEngine = {
  async isVoiceDownloaded(language: AppLanguage): Promise<boolean> {
    if (!isTtsAvailable) return false;
    const { download } = await loadSherpa();
    return download.isModelDownloaded(download.ModelCategory.Tts, VOICE_MODELS[language].id);
  },

  /** Downloads the voice of a language if needed and loads it. */
  prepare(language: AppLanguage, onProgress?: (progress: VoiceDownloadProgress) => void, signal?: AbortSignal): Promise<void> {
    return enqueue(async () => {
      await loadEngine(VOICE_MODELS[language], onProgress, signal);
    });
  },

  /**
   * Speaks `text` into a WAV file in the cache and returns its `file://`
   * address. Returns `null` when the engine made no sound (only symbols).
   */
  synthesize(language: AppLanguage, speakerId: number, text: string, clipName: string): Promise<string | null> {
    return enqueue(async () => {
      const { tts } = await loadSherpa();
      const engine = await loadEngine(VOICE_MODELS[language]);
      const audio = await engine.generateSpeech(text, { sid: speakerId, speed: 1 });
      if (audio.samples.length === 0) return null;
      const file = new File(clipsDirectory(), `${clipName}.wav`);
      if (file.exists) file.delete();
      await tts.saveAudioToFile(audio, toPath(file.uri));
      return file.uri;
    });
  },

  /** Deletes a clip that was played. */
  discardClip(uri: string): void {
    const file = new File(uri);
    if (file.exists) file.delete();
  },

  /** Deletes every clip, when reading stops. */
  clearClips(): void {
    if (!isTtsAvailable) return;
    const directory = new Directory(Paths.cache, CLIPS_DIRECTORY);
    if (directory.exists) directory.delete();
  },

  /** Frees the engine memory. */
  release(): Promise<void> {
    return enqueue(async () => {
      const current = loaded;
      loaded = null;
      await current?.engine.destroy();
    });
  },

  /** Deletes the downloaded voices. */
  async removeVoices(): Promise<void> {
    if (!isTtsAvailable) return;
    await this.release();
    const { download } = await loadSherpa();
    for (const model of Object.values(VOICE_MODELS)) {
      if (await download.isModelDownloaded(download.ModelCategory.Tts, model.id)) await download.deleteModel(download.ModelCategory.Tts, model.id);
    }
  },
};
