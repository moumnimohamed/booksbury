import { fetch as streamingFetch } from 'expo/fetch';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { youtubeService } from '@/services/youtube/youtubeService';
import type { AudioSource } from '@/types/audiobook';
import { isYouTubeHost } from '@/utils/youtubeUrl';

/**
 * The audio layer of the app. Three kinds of sources are accepted:
 *  - the audio track of the YouTube video, downloaded into the app's documents,
 *  - an audio file picked from the device, copied into the app's documents,
 *  - a direct link to an audio file.
 *
 * Downloaded YouTube audio is stored as a regular file source, so the player
 * does not need to know where it came from.
 */
const AUDIO_DIRECTORY = 'audio';

/**
 * YouTube refuses ranges much larger than this on some clients, and a single
 * unranged request gets throttled. 10 MB keeps the request count low (about
 * 14 for a 2.5 hour book) while staying accepted.
 */
const CHUNK_BYTES = 10 * 1024 * 1024;
const CHUNK_ATTEMPTS = 3;

export type DownloadProgress = { receivedBytes: number; totalBytes: number };

export class AudioSourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AudioSourceError';
  }
}

/** Picking and storing files needs the native file system. */
export const supportsLocalFiles = Platform.OS !== 'web';

const audioDirectory = (): Directory => {
  const directory = new Directory(Paths.document, AUDIO_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
};

const storedFile = (fileName: string): File => {
  return new File(Paths.document, AUDIO_DIRECTORY, fileName);
};

const sanitize = (value: string): string => value.replace(/[^A-Za-z0-9_-]/g, '_');

const isAbort = (error: unknown): boolean => error instanceof Error && error.name === 'AbortError';

const fetchChunk = async (url: string, start: number, end: number, signal?: AbortSignal): Promise<Uint8Array> => {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= CHUNK_ATTEMPTS; attempt += 1) {
    try {
      const response = await streamingFetch(`${url}&range=${start}-${end}`, { signal });
      if (!response.ok) throw new AudioSourceError(`YouTube answered with ${response.status} during the download.`);
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength !== end - start + 1) throw new AudioSourceError('YouTube sent an incomplete part of the audio.');
      return bytes;
    } catch (error) {
      if (isAbort(error) || signal?.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof AudioSourceError
    ? lastError
    : new AudioSourceError('The download was interrupted. Check your connection and try again.');
};

export const audioSourceService = {
  /**
   * Opens the system picker and copies the chosen audio file into the app.
   * Resolves to `null` when the user cancels.
   */
  async pickFile(bookId: string): Promise<AudioSource | null> {
    if (!supportsLocalFiles) {
      throw new AudioSourceError('Local files are not available on this platform.');
    }
    const picked = await File.pickFileAsync({ mimeTypes: 'audio/*' });
    if (picked.canceled) return null;

    const source = picked.result;
    const extension = source.extension || '.mp3';
    const fileName = `${sanitize(bookId)}_${Date.now()}${extension}`;
    try {
      await source.copy(new File(audioDirectory(), fileName));
    } catch {
      throw new AudioSourceError('The file could not be copied into the app.');
    }
    return { kind: 'file', fileName, displayName: source.name || fileName };
  },

  /**
   * Downloads the audio track of a YouTube video into the app, in ranged
   * chunks. A partial file is deleted when the download fails or is cancelled.
   */
  async downloadFromYouTube(
    book: { id: string; videoId: string; title: string },
    onProgress?: (progress: DownloadProgress) => void,
    signal?: AbortSignal,
  ): Promise<AudioSource> {
    if (!supportsLocalFiles) {
      throw new AudioSourceError('Downloading audio is not available on this platform.');
    }
    const stream = await youtubeService.getAudioStream(book.videoId, signal);
    const totalBytes = stream.sizeBytes;
    const fileName = `${sanitize(book.id)}_${Date.now()}.m4a`;
    const file = new File(audioDirectory(), fileName);
    file.create();
    const handle = file.open();
    try {
      onProgress?.({ receivedBytes: 0, totalBytes });
      for (let start = 0; start < totalBytes; start += CHUNK_BYTES) {
        const end = Math.min(start + CHUNK_BYTES, totalBytes) - 1;
        const bytes = await fetchChunk(stream.url, start, end, signal);
        await handle.writeBytes(bytes);
        onProgress?.({ receivedBytes: end + 1, totalBytes });
      }
    } catch (error) {
      handle.close();
      if (file.exists) file.delete();
      throw error;
    }
    handle.close();
    return { kind: 'file', fileName, displayName: `${book.title}.m4a` };
  },

  /** Validates a direct audio link typed by the user. */
  fromUrl(input: string): AudioSource {
    let url: URL;
    try {
      url = new URL(input.trim());
    } catch {
      throw new AudioSourceError('Enter a complete link, starting with https://');
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new AudioSourceError('Only http and https links can be played.');
    }
    if (isYouTubeHost(url.hostname)) {
      // A YouTube page is not an audio file. Its audio is downloaded instead.
      throw new AudioSourceError('YouTube links are not audio files. Use "Download From YouTube" instead.');
    }
    return { kind: 'remote', url: url.toString() };
  },

  /** URI the player can open, or `null` when a stored file has gone missing. */
  resolveUri(source: AudioSource): string | null {
    if (source.kind === 'remote') return source.url;
    const file = storedFile(source.fileName);
    return file.exists ? file.uri : null;
  },

  /** Removes the stored copy of a file source. Remote sources need nothing. */
  discard(source: AudioSource | null): void {
    if (!source || source.kind !== 'file' || !supportsLocalFiles) return;
    try {
      const file = storedFile(source.fileName);
      if (file.exists) file.delete();
    } catch {
      // A leftover file only costs disk space. It must not block the caller.
    }
  },

  describe(source: AudioSource | null): string {
    if (!source) return 'No audio attached';
    if (source.kind === 'file') return source.displayName;
    try {
      return new URL(source.url).hostname;
    } catch {
      return source.url;
    }
  },
};
