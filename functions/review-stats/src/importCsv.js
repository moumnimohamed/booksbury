import { Account, AppwriteException, Client, Permission, Query, Role, TablesDB } from 'node-appwrite';

const DATABASE_ID = 'dunkey';
const TABLE_ID = 'flashcards';
const COLLECTIONS = 'flashcard_collections';
const MAX_COLLECTION_CARDS = 250;
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

export function validCsvBatch(input) {
  const cards = input?.cards;
  const collectionId = input?.collectionId || null;
  return Array.isArray(cards) && cards.length >= 1 && cards.length <= 40
    && typeof input.language === 'string' && /^[a-z]{2,5}$/.test(input.language)
    && (collectionId === null || (typeof collectionId === 'string' && idPattern.test(collectionId)))
    && cards.every((card) => card && typeof card.id === 'string' && idPattern.test(card.id)
      && typeof card.text === 'string' && !!card.text.trim() && card.text.length <= 2000
      && typeof card.translation === 'string' && card.translation.length <= 2000
      && typeof card.bookTitle === 'string' && card.bookTitle.length <= 300
      && Number.isSafeInteger(card.createdAt) && card.createdAt >= 0)
    && new Set(cards.map((card) => card.id)).size === cards.length;
}

/** Validate the signed-in user's batch, then create private rows with the Function's key. */
export async function importCsvBatch(req, tables) {
  const input = req.bodyJson ?? {};
  if (!validCsvBatch(input)) return { status: 400, body: { savedIds: [], error: 'Invalid CSV batch.' } };
  const jwt = req.headers['x-appwrite-user-jwt'];
  if (!jwt) return { status: 401, body: { savedIds: [], error: 'Sign in before importing cards.' } };
  const client = new Client().setEndpoint(process.env.APPWRITE_ENDPOINT || process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID).setJWT(jwt);
  let uid;
  try { uid = (await new Account(client).get()).$id; }
  catch { return { status: 401, body: { savedIds: [], error: 'Your session has expired.' } }; }
  const cards = input.cards;
  const language = input.language;
  const collectionId = input.collectionId || null;
  if (collectionId) {
    try { await new TablesDB(client).getRow({ databaseId: DATABASE_ID, tableId: COLLECTIONS, rowId: collectionId }); }
    catch { return { status: 403, body: { savedIds: [], error: 'This collection is unavailable to your account.' } }; }
  }
  const permissions = [Permission.read(Role.user(uid)), Permission.update(Role.user(uid)), Permission.delete(Role.user(uid))];
  const userTables = new TablesDB(client);
  const savedIds = [];
  for (let offset = 0; offset < cards.length; offset += 8) {
    const batch = cards.slice(offset, offset + 8);
    const { total } = await userTables.listRows({ databaseId: DATABASE_ID, tableId: TABLE_ID,
      queries: [collectionId ? Query.equal('collectionId', collectionId) : Query.isNull('collectionId'), Query.limit(1)] });
    if (total + batch.length > MAX_COLLECTION_CARDS) {
      const existing = await Promise.all(batch.map(async (card) => {
        try {
          const row = await userTables.getRow({ databaseId: DATABASE_ID, tableId: TABLE_ID, rowId: card.id });
          return row.text === card.text.trim() && (row.collectionId || null) === collectionId;
        } catch { return false; }
      }));
      if (total + existing.filter((found) => !found).length > MAX_COLLECTION_CARDS)
        return { status: 200, body: { savedIds, error: 'A collection can hold up to 250 cards.' } };
    }
    const results = await Promise.all(batch.map(async (card) => {
      try {
        await tables.createRow({ databaseId: DATABASE_ID, tableId: TABLE_ID, rowId: card.id, permissions,
          data: { ...(collectionId && { collectionId }), text: card.text.trim(),
            translations: JSON.stringify({ [language]: card.translation }), bookId: '', bookTitle: card.bookTitle,
            startSec: 0, endSec: 0, sourceUrl: null, sourceTitle: null, origin: 'form',
            imageFileId: null, imageProvider: null, imageSeed: null, intervalDays: null, dueAt: null,
            reviewedAt: null, createdAt: card.createdAt, updatedAt: Date.now() },
        });
        return { id: card.id, error: null };
      } catch (error) {
        if (error instanceof AppwriteException && error.code === 409) {
          try {
            const existing = await userTables.getRow({ databaseId: DATABASE_ID, tableId: TABLE_ID, rowId: card.id });
            if (existing.text === card.text.trim() && (existing.collectionId || null) === collectionId) return { id: card.id, error: null };
          } catch { /* A row owned by someone else must never count as imported. */ }
        }
        return { id: card.id, error: error instanceof Error ? error.message : 'Could not save card.' };
      }
    }));
    const firstError = results.find((result) => result.error)?.error;
    savedIds.push(...results.filter((result) => !result.error).map((result) => result.id));
    if (firstError) return { status: 200, body: { savedIds, error: firstError } };
  }
  return { status: 200, body: { savedIds } };
}
