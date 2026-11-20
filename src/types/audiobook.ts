/**
 * Where the audio of a book comes from. This is deliberately independent from
 * YouTube: metadata and chapters come from the video, the audio comes from a
 * source the user is allowed to play.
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
