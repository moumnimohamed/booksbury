// Creates what Dunkey needs in an Appwrite project: the `dunkey` database, the
// `flashcards` table with its columns and index, and the `card-images` bucket.
// Safe to run again: what already exists is left as it is.
//
// Usage: put APPWRITE_API_KEY in apps/mobile/.env.local (ignored by git), then run
// `npm run appwrite:setup` from the repo root. The endpoint and project id
// come from the app's EXPO_PUBLIC_APPWRITE_* lines in the same file, unless
// APPWRITE_ENDPOINT and APPWRITE_PROJECT_ID are set. The key needs the
// databases.write and buckets.write scopes.
//
// The ids and sizes mirror packages/shared/src/schema.ts.

import { AppwriteException, Client, Compression, OrderBy, Permission, Role, Storage, TablesDB, TablesDBIndexType } from 'node-appwrite';

const DATABASE_ID = 'dunkey';
const FLASHCARDS_TABLE_ID = 'flashcards';
const CARD_IMAGES_BUCKET_ID = 'card-images';
const SUGGESTION_COVERS_TABLE_ID = 'suggestion_covers';
const MAX_CARD_TEXT = 2000;
const MAX_TITLE = 300;
const MAX_URL = 2000;
const MAX_ID = 64;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const APPWRITE_ENDPOINT = process.env.APPWRITE_ENDPOINT || process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT;
const APPWRITE_PROJECT_ID = process.env.APPWRITE_PROJECT_ID || process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
const APPWRITE_API_KEY = process.env.APPWRITE_API_KEY;
if (!APPWRITE_ENDPOINT || !APPWRITE_PROJECT_ID || !APPWRITE_API_KEY) {
  console.error('Missing settings. Put APPWRITE_API_KEY (and the EXPO_PUBLIC_APPWRITE_* lines) in apps/mobile/.env.local, see apps/mobile/.env.example.');
  process.exit(1);
}

const client = new Client().setEndpoint(APPWRITE_ENDPOINT).setProject(APPWRITE_PROJECT_ID).setKey(APPWRITE_API_KEY);
const tables = new TablesDB(client);
const storage = new Storage(client);

const isMissing = (error) => error instanceof AppwriteException && error.code === 404;
const isConflict = (error) => error instanceof AppwriteException && error.code === 409;

/** Runs `create` unless `read` finds the resource. */
const ensure = async (label, read, create) => {
  try {
    await read();
    console.log(`= ${label} (already there)`);
  } catch (error) {
    if (!isMissing(error)) throw error;
    await create();
    console.log(`+ ${label}`);
  }
};

/** Creates a column, or says it is already there. */
const ensureColumn = async (tableId, key, create) => {
  try {
    await create({ databaseId: DATABASE_ID, tableId, key });
    console.log(`+ column ${tableId}.${key}`);
  } catch (error) {
    if (!isConflict(error)) throw error;
    console.log(`= column ${tableId}.${key} (already there)`);
  }
};

const waitForColumns = async (tableId) => {
  // Columns are built in the background. The index needs them to be available.
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const { columns } = await tables.listColumns({ databaseId: DATABASE_ID, tableId });
    if (columns.every((column) => column.status === 'available')) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('The columns are still being built. Run the script again in a minute.');
};

await ensure(
  `database ${DATABASE_ID}`,
  () => tables.get({ databaseId: DATABASE_ID }),
  () => tables.create({ databaseId: DATABASE_ID, name: 'Dunkey' }),
);

await ensure(
  `table ${FLASHCARDS_TABLE_ID}`,
  () => tables.getTable({ databaseId: DATABASE_ID, tableId: FLASHCARDS_TABLE_ID }),
  () =>
    tables.createTable({
      databaseId: DATABASE_ID,
      tableId: FLASHCARDS_TABLE_ID,
      name: 'Flashcards',
      // Any signed-in user may create a card. Each row then gets read, update and
      // delete permissions for its owner only, set by the app and the extension.
      permissions: [Permission.create(Role.users())],
      rowSecurity: true,
    }),
);

const varchar = (size, required = false) => (params) => tables.createVarcharColumn({ ...params, size, required });
const float = (required = false) => (params) => tables.createFloatColumn({ ...params, required });
const bigint = (required = false) => (params) => tables.createBigIntColumn({ ...params, required });

await ensureColumn(FLASHCARDS_TABLE_ID, 'text', varchar(MAX_CARD_TEXT, true));
await ensureColumn(FLASHCARDS_TABLE_ID, 'translations', (params) => tables.createTextColumn({ ...params, required: false }));
await ensureColumn(FLASHCARDS_TABLE_ID, 'bookId', varchar(MAX_ID));
await ensureColumn(FLASHCARDS_TABLE_ID, 'bookTitle', varchar(MAX_TITLE));
await ensureColumn(FLASHCARDS_TABLE_ID, 'startSec', float());
await ensureColumn(FLASHCARDS_TABLE_ID, 'endSec', float());
await ensureColumn(FLASHCARDS_TABLE_ID, 'sourceUrl', varchar(MAX_URL));
await ensureColumn(FLASHCARDS_TABLE_ID, 'sourceTitle', varchar(MAX_TITLE));
await ensureColumn(FLASHCARDS_TABLE_ID, 'origin', (params) => tables.createEnumColumn({ ...params, elements: ['reader', 'form', 'extension'], required: true }));
await ensureColumn(FLASHCARDS_TABLE_ID, 'imageFileId', varchar(MAX_ID));
await ensureColumn(FLASHCARDS_TABLE_ID, 'imageProvider', varchar(MAX_ID));
await ensureColumn(FLASHCARDS_TABLE_ID, 'imageSeed', bigint());
await ensureColumn(FLASHCARDS_TABLE_ID, 'intervalDays', float());
await ensureColumn(FLASHCARDS_TABLE_ID, 'dueAt', bigint());
await ensureColumn(FLASHCARDS_TABLE_ID, 'reviewedAt', bigint());
await ensureColumn(FLASHCARDS_TABLE_ID, 'createdAt', bigint(true));
await ensureColumn(FLASHCARDS_TABLE_ID, 'updatedAt', bigint(true));

await waitForColumns(FLASHCARDS_TABLE_ID);

try {
  await tables.createIndex({
    databaseId: DATABASE_ID,
    tableId: FLASHCARDS_TABLE_ID,
    key: 'by_created',
    type: TablesDBIndexType.Key,
    columns: ['createdAt'],
    orders: [OrderBy.Desc],
  });
  console.log('+ index by_created');
} catch (error) {
  if (!isConflict(error)) throw error;
  console.log('= index by_created (already there)');
}

await ensure(
  `bucket ${CARD_IMAGES_BUCKET_ID}`,
  () => storage.getBucket({ bucketId: CARD_IMAGES_BUCKET_ID }),
  () =>
    storage.createBucket({
      bucketId: CARD_IMAGES_BUCKET_ID,
      name: 'Card images',
      permissions: [Permission.create(Role.users())],
      fileSecurity: true,
      maximumFileSize: MAX_IMAGE_BYTES,
      allowedFileExtensions: ['jpg', 'jpeg', 'png', 'webp', 'heic'],
      compression: Compression.None,
      encryption: true,
      antivirus: true,
    }),
);

// Covers of the suggested books, shared by every learner. Anyone may read and
// signed-in users may create. While the covers are painted by hand
// (CAN_EDIT_SUGGESTION_COVERS in src/constants/curation.ts), signed-in users
// may also replace them. Set this to false when the covers are done and run
// the script again: after that, nobody can change them from the app.
// The free plan allows one bucket, so the cover files go in card-images,
// each one readable by anyone.
const ALLOW_SUGGESTION_COVER_EDITS = true;
const suggestionCoverPermissions = [
  Permission.read(Role.any()),
  Permission.create(Role.users()),
  ...(ALLOW_SUGGESTION_COVER_EDITS ? [Permission.update(Role.users())] : []),
];

await ensure(
  `table ${SUGGESTION_COVERS_TABLE_ID}`,
  () => tables.getTable({ databaseId: DATABASE_ID, tableId: SUGGESTION_COVERS_TABLE_ID }),
  () =>
    tables.createTable({
      databaseId: DATABASE_ID,
      tableId: SUGGESTION_COVERS_TABLE_ID,
      name: 'Suggestion covers',
      permissions: suggestionCoverPermissions,
      rowSecurity: false,
    }),
);
await tables.updateTable({ databaseId: DATABASE_ID, tableId: SUGGESTION_COVERS_TABLE_ID, permissions: suggestionCoverPermissions });
console.log(`= ${SUGGESTION_COVERS_TABLE_ID}: covers can ${ALLOW_SUGGESTION_COVER_EDITS ? '' : 'not '}be replaced from the app`);

await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'videoId', varchar(32, true));
await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'title', varchar(MAX_TITLE));
await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'author', varchar(MAX_TITLE));
await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'fileId', varchar(MAX_ID, true));
await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'provider', varchar(MAX_ID));
await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'seed', bigint());
await ensureColumn(SUGGESTION_COVERS_TABLE_ID, 'createdAt', bigint(true));

await waitForColumns(SUGGESTION_COVERS_TABLE_ID);

try {
  await tables.createIndex({
    databaseId: DATABASE_ID,
    tableId: SUGGESTION_COVERS_TABLE_ID,
    key: 'by_video',
    type: TablesDBIndexType.Unique,
    columns: ['videoId'],
  });
  console.log('+ index by_video');
} catch (error) {
  if (!isConflict(error)) throw error;
  console.log('= index by_video (already there)');
}

console.log('Done. Next: turn on Google sign-in and add the platforms in the Appwrite console (see README).');
