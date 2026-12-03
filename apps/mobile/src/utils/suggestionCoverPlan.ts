import type { BookCover } from '../types/audiobook';

/**
 * Decisions about the covers of the suggested books, which are shared by
 * every learner through Appwrite: painted once, read by everyone. Pure, so
 * it is tested on its own.
 */

/**
 * Row id of a suggestion's shared cover. YouTube ids may start with `-` or
 * `_`, which Appwrite ids may not, hence the prefix.
 */
export const sharedCoverRowId = (videoId: string): string => `v_${videoId}`;

/** Public address of a shared cover file (the bucket lets anyone read). */
export const sharedCoverUrl = (endpoint: string, projectId: string, bucketId: string, fileId: string): string =>
  `${endpoint.replace(/\/+$/, '')}/storage/buckets/${bucketId}/files/${fileId}/view?project=${encodeURIComponent(projectId)}`;

export type SuggestionCoverPlan = {
  /** Shared covers this phone does not show yet. */
  toAdopt: Record<string, BookCover>;
  /** Covers painted on this phone that nobody shared yet: uploaded, not painted again. */
  toShare: string[];
  /** Suggestions with no cover anywhere: painted, one at a time. */
  toPaint: string[];
};

/**
 * What to do for each suggested video, given the covers on this phone and the
 * shared ones. A shared cover always wins over a local one that was never
 * shared, so every phone ends up showing the same picture.
 */
export const planSuggestionCovers = (
  videoIds: readonly string[],
  localCovers: Readonly<Record<string, BookCover>>,
  sharedCovers: Readonly<Record<string, BookCover>>,
): SuggestionCoverPlan => {
  const plan: SuggestionCoverPlan = { toAdopt: {}, toShare: [], toPaint: [] };
  for (const videoId of new Set(videoIds)) {
    const local = localCovers[videoId];
    const shared = sharedCovers[videoId];
    if (shared) {
      if (local?.remoteFileId !== shared.remoteFileId) plan.toAdopt[videoId] = shared;
    } else if (local?.fileName) {
      plan.toShare.push(videoId);
    } else {
      plan.toPaint.push(videoId);
    }
  }
  return plan;
};

/** How many suggestions show a cover, for a "12 of 55" progress line. */
export const coveredCount = (videoIds: readonly string[], covers: Readonly<Record<string, BookCover>>): number =>
  new Set(videoIds.filter((videoId) => !!covers[videoId])).size;
