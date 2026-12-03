import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Transcript } from '@/types/youtube';

/**
 * Transcripts are stored as one JSON file per book, outside the library
 * store: a long auto-generated transcript can weigh a few megabytes, more
 * than AsyncStorage accepts for a single entry on Android.
 *
 * Without a file system (web) they are only kept for the session.
 */
const TRANSCRIPT_DIRECTORY = 'transcripts';
const hasFileSystem = Platform.OS !== 'web';
const memory = new Map<string, Transcript>();

const sanitize = (value: string): string => value.replace(/[^A-Za-z0-9_-]/g, '_');

const transcriptFile = (bookId: string): File => {
  const directory = new Directory(Paths.document, TRANSCRIPT_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return new File(directory, `${sanitize(bookId)}.json`);
};

export const transcriptService = {
  async load(bookId: string): Promise<Transcript | null> {
    if (!hasFileSystem) return memory.get(bookId) ?? null;
    try {
      const file = transcriptFile(bookId);
      return file.exists ? (JSON.parse(await file.text()) as Transcript) : null;
    } catch {
      return null;
    }
  },

  save(bookId: string, transcript: Transcript): void {
    if (!hasFileSystem) {
      memory.set(bookId, transcript);
      return;
    }
    const file = transcriptFile(bookId);
    if (!file.exists) file.create();
    file.write(JSON.stringify(transcript));
  },

  /** Deletes every stored transcript. */
  clear(): void {
    memory.clear();
    if (!hasFileSystem) return;
    try {
      const directory = new Directory(Paths.document, TRANSCRIPT_DIRECTORY);
      if (directory.exists) directory.delete();
    } catch {
      // Leftover files only cost disk space. They must not block the caller.
    }
  },

  discard(bookId: string): void {
    memory.delete(bookId);
    if (!hasFileSystem) return;
    try {
      const file = transcriptFile(bookId);
      if (file.exists) file.delete();
    } catch {
      // A leftover file only costs disk space. It must not block the caller.
    }
  },
};
