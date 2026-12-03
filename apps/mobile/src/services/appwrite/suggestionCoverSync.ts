import { File, Paths } from 'expo-file-system';
import { AppwriteException, ID, Permission, Query, Role, type Models } from 'react-native-appwrite';

import type { BookCover } from '@/types/audiobook';
import { sharedCoverRowId, sharedCoverUrl } from '@/utils/suggestionCoverPlan';

import { APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, appwriteStorage, appwriteTables, isAppwriteConfigured } from './appwrite';
import { DATABASE_ID, SUGGESTION_COVERS_BUCKET_ID, SUGGESTION_COVERS_TABLE_ID, type SharedSuggestionCover } from './schema';

/**
 * The covers of the suggested books, kept in Appwrite for every learner: the
 * first signed-in phone that paints one uploads it, and every phone after that
 * reads it instead of painting it again.
 */

type SharedCoverRow = Models.Row & SharedSuggestionCover;

const TABLE = { databaseId: DATABASE_ID, tableId: SUGGESTION_COVERS_TABLE_ID } as const;
/** Appwrite's limit of values in one `equal` query, and of rows per page. */
const BATCH_SIZE = 100;
/** Folder of the pictures on the phone (see coverService). */
const COVERS_DIRECTORY = 'covers';

const toCover = (row: SharedCoverRow): BookCover => ({
  url: sharedCoverUrl(APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, SUGGESTION_COVERS_BUCKET_ID, row.fileId),
  fileName: null,
  seed: row.seed ?? 0,
  ...(row.provider && { provider: row.provider }),
  remoteFileId: row.fileId,
});

const contentTypeOf = (fileName: string): string => {
  if (fileName.endsWith('.png')) return 'image/png';
  if (fileName.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
};

/** The shared covers of these videos, by video id. Videos nobody painted yet are absent. */
export const fetchSharedCovers = async (videoIds: readonly string[]): Promise<Record<string, BookCover>> => {
  if (!isAppwriteConfigured || videoIds.length === 0) return {};
  const covers: Record<string, BookCover> = {};
  const unique = [...new Set(videoIds)];
  for (let start = 0; start < unique.length; start += BATCH_SIZE) {
    const batch = unique.slice(start, start + BATCH_SIZE);
    const page = await appwriteTables.listRows<SharedCoverRow>({
      ...TABLE,
      queries: [Query.equal('videoId', batch), Query.limit(BATCH_SIZE)],
      total: false,
    });
    page.rows.forEach((row) => {
      covers[row.videoId] = toCover(row);
    });
  }
  return covers;
};

/**
 * Uploads a cover painted on this phone and records it for everyone. When
 * another phone shared the same book first, its cover is returned instead
 * and the upload is removed, so every phone shows the same picture.
 * Needs a signed-in learner (only they may create).
 */
export const shareCover = async (
  uid: string,
  book: { videoId: string; title: string; author: string },
  cover: BookCover,
): Promise<BookCover> => {
  if (!cover.fileName) throw new Error('Only a cover saved on this phone can be shared.');
  const local = new File(Paths.document, COVERS_DIRECTORY, cover.fileName);
  const uploaded = await appwriteStorage.createFile({
    bucketId: SUGGESTION_COVERS_BUCKET_ID,
    fileId: ID.unique(),
    file: { name: cover.fileName, type: contentTypeOf(cover.fileName), size: local.size ?? 0, uri: local.uri },
    // Everyone sees it. Only the uploader may delete it, which happens when another phone shared the book first.
    permissions: [Permission.read(Role.any()), Permission.delete(Role.user(uid))],
  });
  const data: SharedSuggestionCover = {
    videoId: book.videoId,
    title: book.title.slice(0, 300),
    author: book.author.slice(0, 300),
    fileId: uploaded.$id,
    provider: cover.provider ?? null,
    seed: cover.seed,
    createdAt: Date.now(),
  };
  try {
    const row = await appwriteTables.createRow<SharedCoverRow>({ ...TABLE, rowId: sharedCoverRowId(book.videoId), data });
    return { ...toCover(row), fileName: cover.fileName };
  } catch (error) {
    await appwriteStorage.deleteFile({ bucketId: SUGGESTION_COVERS_BUCKET_ID, fileId: uploaded.$id }).catch(() => undefined);
    const isTaken = error instanceof AppwriteException && error.code === 409;
    if (!isTaken) throw error;
    const winner = await appwriteTables.getRow<SharedCoverRow>({ ...TABLE, rowId: sharedCoverRowId(book.videoId) });
    return toCover(winner);
  }
};
