import { Account, AppwriteException, Client, ID, Permission, Query, Role, Storage, TablesDB, type Models } from 'appwrite';
import { CARD_IMAGES_BUCKET_ID, COLLECTIONS_TABLE_ID, DATABASE_ID, DEFAULT_COLLECTION_ID, FLASHCARDS_TABLE_ID, collectionIdOf, readCollections, type CardCollection, type RemoteCollection, type RemoteFlashcard } from '@booksbury/shared';
import { parseTranslations } from '../../../mobile/src/utils/flashcardRemote';
import type { Flashcard, User } from './types';
import { deleteCollectionCards } from './deleteCollection';

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT?.trim().replace(/\/+$/, '') ?? '';
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID?.trim() ?? '';
export const isAppwriteConfigured = Boolean(endpoint && projectId && projectId !== 'your_project_id');

const client = new Client();
// The browser supplies its origin. Register the hostname in the Appwrite console.
if (isAppwriteConfigured) client.setEndpoint(endpoint).setProject(projectId);

const account = new Account(client);
const tables = new TablesDB(client);
const storage = new Storage(client);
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

export async function loadRemoteCards(): Promise<Flashcard[]> {
  const cards: Flashcard[] = [];
  const limit = 100;
  for (;;) {
    const cursor = cards.at(-1)?.id;
    const { rows } = await tables.listRows<CardRow>({
      ...table,
      queries: [Query.orderDesc('createdAt'), Query.limit(limit), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
    });
    cards.push(...rows.map(fromRow));
    if (rows.length < limit) return cards;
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

export async function saveReview(card: Flashcard) {
  if (!isAppwriteConfigured) return;
  const { reviewedAt, intervalDays, dueAt } = card;
  await tables.updateRow({
    ...table,
    rowId: card.id,
    data: { reviewedAt, intervalDays, dueAt, updatedAt: Date.now() },
  });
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
  const cards = (await loadRemoteCards()).filter((card) => collectionIdOf(card) === id);
  await deleteCollectionCards(cards, (card) => deleteRemoteCard(card.id, card.imageFileId),
    () => tables.deleteRow({ ...collectionTable, rowId: id }).then(() => undefined), onProgress);
}
