/**
 * Where the audio of a book comes from. Audio downloaded from YouTube is a
 * `file` source like any picked file, so the player does not depend on YouTube.
 */
export type AudioSource =
  | {
      kind: 'file';
      /** File name inside the app's audio directory. Never an absolute path. */
      fileName: string;
      /** Original name shown to the user. */
      displayName: string;
    }
  | {
      kind: 'remote';
      url: string;
    };

/** Painted artwork generated for a book. The video thumbnail stays as a fallback. */
export type BookCover = {
  /** Address the image was generated at. */
  url: string;
  /** File name inside the app's covers directory, or `null` when it is not stored locally. */
  fileName: string | null;
  /** Seed of the generation. Another seed gives another painting. */
  seed: number;
  /** Name of the image service that painted it ("Pollinations", "AI Horde"). Absent on photos picked from the phone and on older images. */
  provider?: string;
  /** Id of the picture's file in the Appwrite `card-images` bucket, once uploaded (flashcard pictures). */
  remoteFileId?: string;
};

export type Chapter = {
  id: string;
  index: number;
  title: string;
  startSec: number;
  endSec: number;
  durationSec: number;
};

export type Audiobook = {
  /** Local identifier, derived from the YouTube video id. */
  id: string;
  videoId: string;
  sourceUrl: string;
  title: string;
  author: string;
  description: string;
  thumbnailUrl: string | null;
  /** Generated cover. Absent or `null` means the thumbnail is shown. */
  cover?: BookCover | null;
  /** Total length in seconds. `0` until it is known. */
  durationSec: number;
  /** ISO date of the video publication, when the API provides it. */
  publishedAt: string | null;
  chapters: Chapter[];
  audioSource: AudioSource | null;
  saved: boolean;
  addedAt: number;
};

export type PlaybackProgress = {
  bookId: string;
  chapterId: string | null;
  chapterIndex: number;
  positionSec: number;
  durationSec: number;
  finished: boolean;
  /** Epoch milliseconds of the last time the book was listened to. */
  updatedAt: number;
};

/** Snapshot of the player, used to restore it when the app is reopened. */
export type PlaybackSession = {
  bookId: string;
  chapterId: string | null;
  positionSec: number;
  rate: number;
  updatedAt: number;
};

export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

export const SKIP_INTERVALS = [5, 10, 15, 30] as const;
export type SkipInterval = (typeof SKIP_INTERVALS)[number];
