import { Directory, File, Paths } from 'expo-file-system';
import { AppState } from 'react-native';
import { AppwriteException, Channel, ID, Permission, Query, Role, type Models, type RealtimeResponseEvent } from 'react-native-appwrite';

import { readJson, storageKey, writeJson } from '@/services/storage/keyValueStore';
import type { BookCover } from '@/types/audiobook';
import type { Flashcard } from '@/types/flashcard';
import { applyRemoteChange, cardsMissingImage, cardsToUpload, fromRemote, toRemote } from '@/utils/flashcardRemote';

import { appwriteClient, appwriteStorage, appwriteTables } from './appwrite';
import { CARD_IMAGES_BUCKET_ID, COLLECTIONS_TABLE_ID, DATABASE_ID, FLASHCARDS_TABLE_ID, readCollections, type CardCollection, type RemoteCollection, type RemoteFlashcard } from '@booksbury/shared';

/**
 * Keeps the learner's flashcards in Appwrite, the source of truth: a TablesDB
 * table for the cards, a Storage bucket for their pictures. The phone keeps a
 * copy (the flashcard store) so cards show offline and open fast.
 */

type CardRow = Models.Row & RemoteFlashcard;

/** Folder of the pictures on the phone (see coverService). */
const COVERS_DIRECTORY = 'covers';
/** Uids whose phone cards were already uploaded on this phone: done once per account. */
const UPLOADED_KEY = storageKey('cards-uploaded-for');
/** Rows per request when reading the whole table. */
const PAGE_SIZE = 100;

const TABLE = { databaseId: DATABASE_ID, tableId: FLASHCARDS_TABLE_ID } as const;
const COLLECTIONS = { databaseId: DATABASE_ID, tableId: COLLECTIONS_TABLE_ID };
const CARDS_CHANNEL = Channel.tablesdb(DATABASE_ID).table(FLASHCARDS_TABLE_ID).row().toString();

/** Only the owner reads, changes or deletes a card or its picture. */
const ownerPermissions = (uid: string): string[] => [
  Permission.read(Role.user(uid)),
  Permission.update(Role.user(uid)),
  Permission.delete(Role.user(uid)),
];

const isNotFound = (error: unknown): boolean => error instanceof AppwriteException && error.code === 404;

export async function createCollection(uid: string, name: string): Promise<CardCollection> {
  const data = { name, createdAt: Date.now() };
  const row = await appwriteTables.createRow({
    ...COLLECTIONS, rowId: ID.unique(), data, permissions: ownerPermissions(uid),
  });
  return { id: row.$id, ...data };
}

const listCollections = () => readCollections((limit, cursor) =>
  appwriteTables.listRows<Models.Row & RemoteCollection>({
    ...COLLECTIONS, queries: [Query.limit(limit), ...(cursor ? [Query.cursorAfter(cursor)] : [])], total: false,
  }),
).catch((error) => {
  // A project awaiting the additive migration can still use Default.
  if (isNotFound(error)) return [];
  throw error;
});

const contentTypeOf = (fileName: string): string => {
  if (fileName.endsWith('.png')) return 'image/png';
  if (fileName.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
};

/**
 * Uploads a card's picture to the bucket when it is only on the phone, and
 * returns the picture with its file id. A picture already uploaded is
 * returned as it is.
 */
export const uploadCardImage = async (uid: string, image: BookCover): Promise<BookCover> => {
  if (image.remoteFileId || !image.fileName) return image;
  const local = new File(Paths.document, COVERS_DIRECTORY, image.fileName);
  if (!local.exists) return image;
  const uploaded = await appwriteStorage.createFile({
    bucketId: CARD_IMAGES_BUCKET_ID,
    fileId: ID.unique(),
    file: { name: image.fileName, type: contentTypeOf(image.fileName), size: local.size ?? 0, uri: local.uri },
    permissions: ownerPermissions(uid),
  });
  return { ...image, remoteFileId: uploaded.$id };
};

/**
 * Writes a card to Appwrite (created or replaced), uploading its picture
 * first when needed. Returns the card as saved, so the phone can keep the
 * picture's file id.
 */
export const saveCard = async (uid: string, card: Flashcard): Promise<Flashcard> => {
  const image = card.image ? await uploadCardImage(uid, card.image) : null;
  const saved: Flashcard = { ...card, image };
  await appwriteTables.upsertRow({ ...TABLE, rowId: card.id, data: toRemote(saved, Date.now()), permissions: ownerPermissions(uid) });
  return saved;
};

/** Deletes a replaced picture from the bucket (after a new photo or a new painting). A picture already gone is not an error. */
export const deleteRemoteImage = async (image: BookCover | null | undefined): Promise<void> => {
  if (!image?.remoteFileId) return;
  await appwriteStorage.deleteFile({ bucketId: CARD_IMAGES_BUCKET_ID, fileId: image.remoteFileId }).catch(() => undefined);
};

/** Deletes a card and its picture from Appwrite. A card already gone is not an error. */
export const deleteCard = async (card: Pick<Flashcard, 'id' | 'image'>): Promise<void> => {
  try {
    await appwriteTables.deleteRow({ ...TABLE, rowId: card.id });
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  await deleteRemoteImage(card.image);
};

/** Every card of the signed-in account, newest first. Row security only returns the learner's own rows. */
const listAllCards = async (): Promise<CardRow[]> => {
  const rows: CardRow[] = [];
  for (;;) {
    const cursor = rows.at(-1)?.$id;
    const page = await appwriteTables.listRows<CardRow>({
      ...TABLE,
      queries: [Query.orderDesc('createdAt'), Query.limit(PAGE_SIZE), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
      total: false,
    });
    rows.push(...page.rows);
    if (page.rows.length < PAGE_SIZE) return rows;
  }
};

/**
 * Deletes every card of the signed-in account and its picture, read from
 * Appwrite so cards added in Chrome or on another phone go too. Used when the
 * account is deleted: only the owner's session can find exactly their rows.
 */
export const deleteAllCards = async (): Promise<void> => {
  for (const row of await listAllCards()) {
    await deleteCard({ id: row.$id, image: row.imageFileId ? { url: '', fileName: null, seed: 0, remoteFileId: row.imageFileId } : null });
  }
  for (const collection of await listCollections()) {
    await appwriteTables.deleteRow({ ...COLLECTIONS, rowId: collection.id });
  }
};

/**
 * The first time an account signs in on this phone, the cards made on the
 * phone before (without an account) are uploaded. After that, Appwrite alone
 * decides which cards exist: a card deleted on another device stays deleted.
 */
export const uploadPhoneCardsOnce = async (uid: string, localCards: readonly Flashcard[]): Promise<void> => {
  const doneFor = (await readJson<string[]>(UPLOADED_KEY)) ?? [];
  if (doneFor.includes(uid)) return;
  const remoteIds = new Set((await listAllCards()).map((row) => row.$id));
  for (const card of cardsToUpload(localCards, remoteIds)) {
    await saveCard(uid, card);
  }
  await writeJson(UPLOADED_KEY, [...doneFor, uid]);
};

/** Downloads a card's picture from the bucket into the covers folder, and returns its file name. */
const downloadCardImage = async (cardId: string, fileId: string): Promise<string> => {
  const bytes = await appwriteStorage.getFileView({ bucketId: CARD_IMAGES_BUCKET_ID, fileId });
  const directory = new Directory(Paths.document, COVERS_DIRECTORY);
  if (!directory.exists) directory.create({ intermediates: true });
  // The extension does not matter to the image decoders, which read the file's header.
  const fileName = `${cardId}_${fileId}.jpg`;
  const file = new File(directory, fileName);
  if (!file.exists) file.create();
  file.write(new Uint8Array(bytes));
  return fileName;
};

/**
 * Follows the account's cards (newest first) and hands every change to
 * `onCards`: the whole list once, then each live change from Appwrite
 * Realtime (cards added in Chrome or on another phone). The list is read
 * again when the app comes back to the foreground, because live events sent
 * while the phone was asleep are not replayed. `currentCards` is the phone's
 * copy, so pictures already on the phone are not downloaded again.
 * Returns the unsubscribe.
 */
export const watchCards = (
  currentCards: () => readonly Flashcard[],
  onCards: (cards: Flashcard[]) => void,
  onCollections: (collections: CardCollection[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  let isActive = true;
  const downloading = new Set<string>();

  const fetchMissingImages = async (): Promise<void> => {
    for (const card of cardsMissingImage(currentCards())) {
      const fileId = card.image?.remoteFileId;
      if (!isActive || !fileId || downloading.has(fileId)) continue;
      downloading.add(fileId);
      try {
        const fileName = await downloadCardImage(card.id, fileId);
        if (!isActive) return;
        onCards(
          currentCards().map((candidate) =>
            candidate.image?.remoteFileId === fileId ? { ...candidate, image: { ...candidate.image, fileName } } : candidate,
          ),
        );
      } catch {
        // The picture is tried again on the next load. The card shows without it meanwhile.
      } finally {
        downloading.delete(fileId);
      }
    }
  };

  const publish = (cards: Flashcard[]): void => {
    onCards(cards);
    void fetchMissingImages();
  };

  const load = async (): Promise<void> => {
    try {
      const rows = await listAllCards();
      if (!isActive) return;
      const byId = new Map(currentCards().map((card) => [card.id, card]));
      publish(rows.map((row) => fromRemote(row.$id, row, byId.get(row.$id))));
    } catch (error) {
      if (isActive) onError(error instanceof Error ? error : new Error('The cards could not be read.'));
    }
  };

  const handleEvent = (event: RealtimeResponseEvent<CardRow>): void => {
    const row = event.payload;
    if (!isActive || !row?.$id) return;
    const isDeleted = event.events.some((name) => name.endsWith('.delete'));
    const cards = currentCards();
    const previous = cards.find((card) => card.id === row.$id);
    publish(applyRemoteChange(cards, fromRemote(row.$id, row, previous), isDeleted));
  };

  let revision = 0;
  const refreshCollections = async () => {
    const request = ++revision;
    try {
      const collections = await listCollections();
      if (isActive && request === revision) onCollections(collections);
    } catch (error) {
      if (isActive && error instanceof Error) onError(error);
    }
  };
  const unsubscribe = appwriteClient.subscribe<CardRow>(CARDS_CHANNEL, handleEvent);
  const channel = Channel.tablesdb(DATABASE_ID).table(COLLECTIONS_TABLE_ID).row().toString();
  const stopCollections = appwriteClient.subscribe(channel, () => void refreshCollections());
  const appStateSubscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void refreshCollections();
      void load();
    }
  });
  void refreshCollections();
  void load();

  return () => {
    isActive = false;
    unsubscribe();
    stopCollections();
    appStateSubscription.remove();
  };
};
