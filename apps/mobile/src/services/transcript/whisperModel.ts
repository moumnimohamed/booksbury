import { fetch as streamingFetch } from 'expo/fetch';
import { Directory, File, Paths } from 'expo-file-system';
import { initWhisper, type WhisperContext } from 'whisper.rn/index';

import { i18n } from '@/i18n/i18n';
import type { WhisperModelName } from '@/store/settingsStore';

/**
 * Multilingual ggml models from the whisper.cpp project on Hugging Face.
 * Audiobooks come in every language, so the English-only models are not used.
 */
const MODELS: Record<WhisperModelName, { fileName: string; url: string }> = {
  tiny: {
    fileName: 'ggml-tiny.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin',
  },
  base: {
    fileName: 'ggml-base.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin',
  },
};

const MODEL_DIRECTORY = 'models';

const modelDirectory = (): Directory => {
  const directory = new Directory(Paths.document, MODEL_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
};

const modelFile = (name: WhisperModelName): File => {
  return new File(modelDirectory(), MODELS[name].fileName);
};

let loaded: { name: WhisperModelName; context: WhisperContext } | null = null;
let loading: Promise<WhisperContext> | null = null;

/** Downloads the model to a temporary file, then moves it in place, so a cut download is never used. */
const download = async (name: WhisperModelName, onProgress?: (ratio: number) => void, signal?: AbortSignal): Promise<File> => {
  const target = modelFile(name);
  const partial = new File(modelDirectory(), `${MODELS[name].fileName}.part`);
  if (partial.exists) partial.delete();

  const response = await streamingFetch(MODELS[name].url, { signal });
  if (!response.ok || !response.body) throw new Error(i18n.t('errors.speechModelNotDownloaded', { status: response.status }));
  const totalBytes = Number(response.headers.get('content-length') ?? 0);

  partial.create();
  const handle = partial.open();
  let received = 0;
  try {
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      await handle.writeBytes(value);
      received += value.byteLength;
      if (totalBytes > 0) onProgress?.(received / totalBytes);
    }
  } catch (error) {
    handle.close();
    if (partial.exists) partial.delete();
    throw error;
  }
  handle.close();
  partial.move(target);
  return target;
};

export const whisperModel = {
  isDownloaded(name: WhisperModelName): boolean {
    return modelFile(name).exists;
  },

  /** Size on disk of the downloaded models, in bytes. */
  downloadedBytes(): number {
    return (Object.keys(MODELS) as WhisperModelName[]).reduce((total, name) => {
      const file = modelFile(name);
      return total + (file.exists ? (file.size ?? 0) : 0);
    }, 0);
  },

  /**
   * Returns a ready Whisper context, downloading the model on first use.
   * The context is kept for the session: loading it takes a few seconds.
   */
  async load(name: WhisperModelName, onProgress?: (ratio: number) => void, signal?: AbortSignal): Promise<WhisperContext> {
    if (loaded?.name === name) return loaded.context;
    if (loading) return loading;

    loading = (async () => {
      if (loaded) {
        await loaded.context.release();
        loaded = null;
      }
      const file = modelFile(name).exists ? modelFile(name) : await download(name, onProgress, signal);
      const context = await initWhisper({ filePath: file.uri });
      loaded = { name, context };
      return context;
    })();
    try {
      return await loading;
    } finally {
      loading = null;
    }
  },

  /** Frees the model memory (about 400 MB for base) when transcription is over. */
  async release(): Promise<void> {
    const current = loaded;
    loaded = null;
    await current?.context.release();
  },

  /** Deletes the downloaded models. */
  async remove(): Promise<void> {
    await this.release();
    const directory = new Directory(Paths.document, MODEL_DIRECTORY);
    if (directory.exists) directory.delete();
  },
};
