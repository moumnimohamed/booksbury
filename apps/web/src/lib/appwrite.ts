import { Account, AppwriteException, Client, Functions, ID, Permission, Query, Role, Storage, TablesDB, type Models } from 'appwrite';
import { CARD_IMAGES_BUCKET_ID, CARD_PROGRESS_TABLE_ID, COLLECTIONS_TABLE_ID, DAILY_STATS_TABLE_ID, DATABASE_ID, DEFAULT_COLLECTION_ID, FLASHCARDS_TABLE_ID, REVIEW_EVENTS_TABLE_ID, USER_SETTINGS_TABLE_ID, WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, readCollections, type CardCollection, type RemoteCardProgress, type RemoteCollection, type RemoteDailyStats, type RemoteFlashcard, type RemoteReviewEvent, type RemoteUserSettings, type RemoteWebPushSubscription } from '@booksbury/shared';
import { parseTranslations } from '../../../mobile/src/utils/flashcardRemote';
import type { Flashcard, User } from './types';
import { deleteCollectionCards } from './deleteCollection';
import { readCollectionRows } from './collectionRows';
import type { CardProgress } from '../../../mobile/src/utils/learning';

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT?.trim().replace(/\/+$/, '') ?? '';
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID?.trim() ?? '';
export const isAppwriteConfigured = Boolean(endpoint && projectId && projectId !== 'your_project_id');

export function appwriteConnectionHelp(): string {
  const hostname = typeof window === 'undefined' ? 'this site' : window.location.hostname;
  let endpointHost = 'the configured endpoint';
  try {
    endpointHost = new URL(endpoint).hostname;
  } catch {
    // Keep the message useful when the configured URL is malformed.
  }
  return `Could not reach Appwrite at ${endpointHost} from ${hostname}. Check the regional Appwrite endpoint and project ID in Vercel, and add ${hostname} as an Appwrite Web platform. Redeploy after changing Vercel variables.`;
}

const client = new Client();
// The browser supplies its origin. Register the hostname in the Appwrite console.
if (isAppwriteConfigured) client.setEndpoint(endpoint).setProject(projectId);

const account = new Account(client);
const tables = new TablesDB(client);
const storage = new Storage(client);
const functions = new Functions(client);
const table = { databaseId: DATABASE_ID, tableId: FLASHCARDS_TABLE_ID };
const collectionTable = { databaseId: DATABASE_ID, tableId: COLLECTIONS_TABLE_ID };
const ownerPermissions = (uid: string) => {
  const owner = Role.user(uid);
  return [Permission.read(owner), Permission.update(owner), Permission.delete(owner)];
};

export const loadRemoteCollections = () => readCollections((limit, cursor) =>
  tables.listRows<Models.Row & RemoteCollection>({
    ...collectionTable, queries: [Query.limit(limit), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
  }),
).catch((error) => {
  if (error instanceof AppwriteException && error.code === 404) return [];
  throw error;
});

export async function createCollection(uid: string, name: string): Promise<CardCollection> {
  const data = { name, createdAt: Date.now() };
  const role = Role.user(uid);
  if (!isAppwriteConfigured) return { id: crypto.randomUUID(), ...data };
  const row = await tables.createRow({
    ...collectionTable,
    rowId: ID.unique(),
    data,
    permissions: [Permission.read(role), Permission.update(role), Permission.delete(role)],
  });
  return { id: row.$id, ...data };
}

async function currentUser(): Promise<User> {
  const user = await account.get();
  return { uid: user.$id, name: user.name || user.email.split('@')[0] || 'Learner', email: user.email };
}

export async function appwriteUser(): Promise<User | null> {
  if (!isAppwriteConfigured) return null;
  try {
    return await currentUser();
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) return null;
    throw error;
  }
}

export async function imageAuthToken(): Promise<string> {
  if (!isAppwriteConfigured) throw new Error('Sign in with Appwrite to generate images.');
  return (await account.createJWT()).jwt;
}

export async function login(email: string, password: string): Promise<User> {
  await account.createEmailPasswordSession({ email: email.trim(), password });
  return currentUser();
}

export async function signup(name: string, email: string, password: string): Promise<User> {
  await account.create({ userId: ID.unique(), email: email.trim(), password, name: name.trim() });
  return login(email, password);
}

export async function logout() {
  if (!isAppwriteConfigured) return;
  try {
    await account.deleteSession({ sessionId: 'current' });
  } catch (error) {
    if (!(error instanceof AppwriteException && error.code === 401)) throw error;
  }
}

type CardRow = Models.Row & RemoteFlashcard;

function fromRow(row: CardRow): Flashcard {
  const translations = parseTranslations(row.translations);
  return {
    id: row.$id,
    collectionId: row.collectionId ?? null,
    text: row.text,
    translations,
    translation: Object.values(translations)[0] || '',
    bookTitle: row.bookTitle || row.sourceTitle || '',
    image: row.imageFileId
      ? storage.getFileView({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: row.imageFileId }).toString()
      : undefined,
    imageFileId: row.imageFileId,
    imageProvider: row.imageProvider,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt ?? undefined,
    dueAt: row.dueAt ?? undefined,
    intervalDays: row.intervalDays ?? undefined,
  };
}

export async function loadRemoteCards(collectionId: string): Promise<Flashcard[]> {
  const rows = await readCollectionRows<CardRow>(collectionId, DEFAULT_COLLECTION_ID,
    (queries) => tables.listRows<CardRow>({ ...table, queries }));
  return rows.map(fromRow);
}

/** Read all cards only for a learner who opened the cross-collection weekly reminder. */
export async function loadRemoteWeeklyCards(): Promise<Flashcard[]> {
  const rows: CardRow[] = [];
  for (;;) {
    const page = await tables.listRows<CardRow>({ ...table, queries: [Query.limit(100),
      ...(rows.length ? [Query.cursorAfter(rows.at(-1)!.$id)] : [])] });
    rows.push(...page.rows);
    if (page.rows.length < 100) return rows.map(fromRow);
  }
}

export async function saveRemoteCard(card: Flashcard, previous?: Flashcard, translateTo = 'en', uid?: string) {
  const translations = { ...previous?.translations };
  const language = Object.keys(translations)[0] || translateTo;
  if (card.translation) translations[language] = card.translation;
  else delete translations[language];
  if (!isAppwriteConfigured) return { ...card, translations };

  let newImageId: string | null = null;
  if (card.image?.startsWith('data:image/')) {
    if (!uid) throw new Error('Sign in before saving an image.');
    const blob = await (await fetch(card.image)).blob();
    if (!blob.type.startsWith('image/') || blob.size > 5 * 1024 * 1024) throw new Error('The generated image is too large.');
    const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const uploaded = await storage.createFile({
      bucketId: CARD_IMAGES_BUCKET_ID, fileId: ID.unique(),
      file: new File([blob], `card-${card.id}.${extension}`, { type: blob.type }),
      permissions: ownerPermissions(uid),
    });
    newImageId = uploaded.$id;
  }
  const removeImage = !!previous?.imageFileId && !card.image;
  const updatedAt = Date.now();
  try {
    if (previous) {
      // Keep the phone's original source, other translations and review data.
      await tables.updateRow({
        ...table,
        rowId: card.id,
        data: {
          updatedAt,
          ...(card.collectionId !== previous.collectionId && { collectionId: card.collectionId ?? null }),
          ...(card.text !== previous.text && { text: card.text }),
          ...(card.bookTitle !== previous.bookTitle && { bookTitle: card.bookTitle }),
          ...(card.translation !== previous.translation && { translations: JSON.stringify(translations) }),
          ...(newImageId && { imageFileId: newImageId, imageProvider: card.imageProvider ?? null }),
          ...(removeImage && { imageFileId: null, imageProvider: null }),
        },
      });
    } else {
      const data: RemoteFlashcard = {
        ...(card.collectionId && { collectionId: card.collectionId }),
        text: card.text,
        translations: JSON.stringify(translations),
        bookId: '',
        bookTitle: card.bookTitle || '',
        startSec: 0,
        endSec: 0,
        sourceUrl: null,
        sourceTitle: null,
        origin: 'form',
        imageFileId: newImageId,
        imageProvider: card.imageProvider ?? null,
        imageSeed: null,
        intervalDays: null,
        dueAt: null,
        reviewedAt: null,
        createdAt: card.createdAt,
        updatedAt,
      };
      await tables.createRow({ ...table, rowId: card.id, data, ...(uid && { permissions: ownerPermissions(uid) }) });
    }
  } catch (error) {
    if (newImageId) await storage.deleteFile({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: newImageId }).catch(() => undefined);
    throw error;
  }
  if ((newImageId || removeImage) && previous?.imageFileId) {
    void storage.deleteFile({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: previous.imageFileId }).catch(() => undefined);
  }
  return { ...card, translations, imageFileId: newImageId ?? (removeImage ? null : previous?.imageFileId ?? null),
    image: newImageId ? storage.getFileView({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: newImageId }).toString() : card.image };
}

/** One browser request carries a batch; the authenticated Function sets private row permissions. */
export async function importRemoteCards(
  cards: Flashcard[], language: string,
  progress: (count: number) => void, onRateLimit: (seconds: number) => void,
): Promise<{ saved: Flashcard[]; error: unknown }> {
  const saved: Flashcard[] = [];
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  for (let offset = 0; offset < cards.length; offset += 40) {
    const batch = cards.slice(offset, offset + 40);
    let failure: unknown = null;
    let completed: string[] = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const execution = await functions.createExecution({ functionId: 'review-stats', async: false,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'csv-import', language, collectionId: batch[0].collectionId ?? null,
            cards: batch.map((card) => ({ id: card.id, text: card.text, translation: card.translation,
              bookTitle: card.bookTitle ?? '', createdAt: card.createdAt })) }),
        });
        const response = JSON.parse(execution.responseBody || '{}') as { savedIds?: string[]; error?: string };
        completed = response.savedIds ?? [];
        failure = response.error || (execution.responseStatusCode !== 200 ? `Import failed (${execution.responseStatusCode}).` : null);
        if (execution.responseStatusCode >= 500 && attempt < 3) {
          await pause(2000 * 2 ** attempt);
          continue;
        }
        break;
      } catch (error) {
        failure = error;
        const code = (error as { code?: number })?.code;
        if (attempt === 3 || (code !== undefined && code !== 408 && code !== 429 && code < 500)) break;
        if (code === 429) {
          onRateLimit(60);
          await pause(60_000);
          onRateLimit(0);
        } else await pause(2000 * 2 ** attempt);
      }
    }
    const confirmed = new Set(completed);
    saved.push(...batch.filter((card) => confirmed.has(card.id)).map((card) => ({ ...card, translations: { [language]: card.translation } })));
    progress(saved.length);
    if (failure) return { saved, error: failure };
    if (completed.length !== batch.length) return { saved, error: new Error('Appwrite did not confirm this batch. Ask the project owner to deploy the updated review-stats Function.') };
  }
  return { saved, error: null };
}

const learningTable = (tableId: string) => ({ databaseId: DATABASE_ID, tableId });

async function listOwnedRows<T extends Models.Row>(tableId: string, uid: string, extra: string[] = []): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const page = await tables.listRows<T>({ ...learningTable(tableId),
      queries: [Query.equal('userId', uid), ...extra, Query.limit(100), ...(rows.length ? [Query.cursorAfter(rows.at(-1)!.$id)] : [])],
    });
    rows.push(...page.rows);
    if (page.rows.length < 100) return rows;
  }
}

export async function loadRemoteProgress(uid: string): Promise<CardProgress[]> {
  if (!isAppwriteConfigured) return [];
  return (await listOwnedRows<Models.Row & RemoteCardProgress>(CARD_PROGRESS_TABLE_ID, uid)).map((row) => ({
    cardId: row.cardId, status: row.status, correctStreak: row.correctStreak,
    rightCount: row.rightCount, wrongCount: row.wrongCount,
    lastSessionId: row.lastSessionId ?? null, lastReviewedAt: row.lastReviewedAt ?? null,
    knownAt: row.knownAt ?? null, updatedAt: row.updatedAt,
  }));
}

export async function loadRemoteDailyStats(uid: string, fromDay: string): Promise<RemoteDailyStats[]> {
  if (!isAppwriteConfigured) return [];
  return (await listOwnedRows<Models.Row & RemoteDailyStats>(DAILY_STATS_TABLE_ID, uid,
    [Query.greaterThanEqual('day', fromDay), Query.orderAsc('day')])).map((row) => ({
    userId: row.userId, day: row.day, reviewed: row.reviewed, remembered: row.remembered,
    forgotten: row.forgotten, becameKnown: row.becameKnown, toRememberAtEnd: row.toRememberAtEnd,
  }));
}

export async function loadRemoteReminder(uid: string): Promise<RemoteUserSettings | null> {
  if (!isAppwriteConfigured) return null;
  try {
    const row = await tables.getRow<Models.Row & RemoteUserSettings>({ ...learningTable(USER_SETTINGS_TABLE_ID), rowId: uid });
    return { reminderEnabled: row.reminderEnabled, reminderWeekday: row.reminderWeekday,
      reminderTime: row.reminderTime, timezone: row.timezone, reminderPromptShown: row.reminderPromptShown,
      updatedAt: row.updatedAt };
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 404) return null;
    throw error;
  }
}

export async function writeRemoteProgress(uid: string, progress: CardProgress): Promise<void> {
  if (!isAppwriteConfigured) return;
  await tables.upsertRow({ ...learningTable(CARD_PROGRESS_TABLE_ID), rowId: progress.cardId,
    data: { ...progress, userId: uid }, permissions: ownerPermissions(uid) });
}

export async function deleteRemoteProgress(cardId: string): Promise<void> {
  if (!isAppwriteConfigured) return;
  await tables.deleteRow({ ...learningTable(CARD_PROGRESS_TABLE_ID), rowId: cardId });
}

export async function writeRemoteEvent(uid: string, id: string, event: Omit<RemoteReviewEvent, 'userId'>): Promise<void> {
  if (!isAppwriteConfigured) return;
  await tables.createRow({ ...learningTable(REVIEW_EVENTS_TABLE_ID), rowId: id,
    data: { ...event, userId: uid }, permissions: [Permission.read(Role.user(uid))] });
}

export async function writeRemoteReminder(uid: string, reminder: RemoteUserSettings): Promise<void> {
  if (!isAppwriteConfigured) return;
  await tables.upsertRow({ ...learningTable(USER_SETTINGS_TABLE_ID), rowId: uid,
    data: reminder, permissions: ownerPermissions(uid) });
}

export async function writePushSubscription(uid: string, id: string, subscription: RemoteWebPushSubscription): Promise<void> {
  await tables.upsertRow({ ...learningTable(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID), rowId: id,
    data: subscription, permissions: ownerPermissions(uid) });
}

export async function deletePushSubscription(id: string): Promise<void> {
  await tables.deleteRow({ ...learningTable(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID), rowId: id });
}

export async function deleteRemoteCard(id: string, imageFileId?: string | null) {
  if (!isAppwriteConfigured) return;
  await tables.deleteRow({ ...table, rowId: id });
  if (imageFileId) await storage.deleteFile({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: imageFileId }).catch(() => undefined);
}

/** Delete cards first, then the named collection. A failed write leaves it retryable. */
export async function deleteRemoteCollection(id: string, onProgress: (done: number, total: number) => void) {
  if (id === DEFAULT_COLLECTION_ID) throw new Error('The Default collection cannot be deleted.');
  if (!isAppwriteConfigured) return;
  const cards = await loadRemoteCards(id);
  await deleteCollectionCards(cards, (card) => deleteRemoteCard(card.id, card.imageFileId),
    () => tables.deleteRow({ ...collectionTable, rowId: id }).then(() => undefined), onProgress);
}
