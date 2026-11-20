import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { AudioSource } from '@/types/audiobook';
import { isYouTubeHost } from '@/utils/youtubeUrl';

/**
 * The audio layer of the app. It knows nothing about YouTube metadata.
 *
 * Two kinds of sources are accepted, both supplied by the user:
 *  - an audio file picked from the device, copied into the app's documents,
 *  - a direct link to an audio file the user has the right to play.
 *
 * YouTube stream extraction is intentionally not implemented: it breaks
 * YouTube's terms of service and relies on undocumented, unstable endpoints.
 */
const AUDIO_DIRECTORY = 'audio';

export class AudioSourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AudioSourceError';
  }
}

/** Picking and storing files needs the native file system. */
export const supportsLocalFiles = Platform.OS !== 'web';

function audioDirectory(): Directory {
  const directory = new Directory(Paths.document, AUDIO_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

function storedFile(fileName: string): File {
  return new File(Paths.document, AUDIO_DIRECTORY, fileName);
}

const sanitize = (value: string): string => value.replace(/[^A-Za-z0-9_-]/g, '_');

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
      throw new AudioSourceError(
        'YouTube links cannot be used as an audio source. Use an audio file or a direct audio link you are allowed to play.',
      );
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
