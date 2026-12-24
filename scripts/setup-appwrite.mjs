// Creates what Dunkey needs in an Appwrite project: the `dunkey` database, the
// `flashcards` table with its columns and index, the `card-images` bucket, the
// suggestion covers, and the learning tables (card progress, review events,
// daily stats, user settings). Safe to run again: what already exists is left
// as it is.
//
// Usage: put APPWRITE_API_KEY in apps/mobile/.env.local (ignored by git), then run
// `npm run appwrite:setup` from the repo root. The endpoint and project id
// come from the app's EXPO_PUBLIC_APPWRITE_* lines in the same file, unless
// APPWRITE_ENDPOINT and APPWRITE_PROJECT_ID are set. The key needs the
// databases.write and buckets.write scopes.
//
// The ids and sizes mirror packages/shared/src/schema.ts.

import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { AppwriteException, Client, Compression, Functions, OrderBy, Permission, ProjectKeyScopes, Role, Runtime, Storage, TablesDB, TablesDBIndexType } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const DATABASE_ID = 'dunkey';
const FLASHCARDS_TABLE_ID = 'flashcards';
const COLLECTIONS_TABLE_ID = 'flashcard_collections';
const CARD_IMAGES_BUCKET_ID = 'card-images';
const SUGGESTION_COVERS_TABLE_ID = 'suggestion_covers';
const CARD_PROGRESS_TABLE_ID = 'card_progress';
const REVIEW_EVENTS_TABLE_ID = 'review_events';
const DAILY_STATS_TABLE_ID = 'daily_stats';
const USER_SETTINGS_TABLE_ID = 'user_settings';
const WEB_PUSH_SUBSCRIPTIONS_TABLE_ID = 'web_push_subscriptions';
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

// Run separately on existing installations without changing any function or bucket.
// Unassigned rows already belong to Default, so this never rewrites learner data.
async function setupCollections() {
  await ensureColumn(FLASHCARDS_TABLE_ID, 'collectionId', (params) =>
    tables.createVarcharColumn({ ...params, size: MAX_ID, required: false }));
  await ensure(
    `table ${COLLECTIONS_TABLE_ID}`,
    () => tables.getTable({ databaseId: DATABASE_ID, tableId: COLLECTIONS_TABLE_ID }),
    () => tables.createTable({
      databaseId: DATABASE_ID, tableId: COLLECTIONS_TABLE_ID, name: 'Flashcard collections',
      permissions: [Permission.create(Role.users())], rowSecurity: true,
    }),
  );
  await ensureColumn(COLLECTIONS_TABLE_ID, 'name', (params) => tables.createVarcharColumn({ ...params, size: 80, required: true }));
  await ensureColumn(COLLECTIONS_TABLE_ID, 'createdAt', (params) => tables.createBigIntColumn({ ...params, required: true }));
  await Promise.all([waitForColumns(FLASHCARDS_TABLE_ID), waitForColumns(COLLECTIONS_TABLE_ID)]);
}

if (process.argv.includes('--collections-only')) {
  await setupCollections();
  console.log('Collections ready.');
  process.exit(0);
}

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

await setupCollections();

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

// ---------------------------------------------------------------- Learning
// The swipe review (apps/mobile/src/utils/learning.ts). Each learner reads and
// writes only their own rows: the tables let signed-in users create, and the
// app gives each row read, update and delete permissions for its owner.

/** Creates an index, or says it is already there. */
const ensureIndex = async (tableId, key, type, columns, orders) => {
  try {
    await tables.createIndex({ databaseId: DATABASE_ID, tableId, key, type, columns, ...(orders && { orders }) });
    console.log(`+ index ${tableId}.${key}`);
  } catch (error) {
    if (!isConflict(error)) throw error;
    console.log(`= index ${tableId}.${key} (already there)`);
  }
};

const ensureTable = (tableId, name, permissions) =>
  ensure(
    `table ${tableId}`,
    () => tables.getTable({ databaseId: DATABASE_ID, tableId }),
    () => tables.createTable({ databaseId: DATABASE_ID, tableId, name, permissions, rowSecurity: true }),
  );

const integer = (required = false) => (params) => tables.createIntegerColumn({ ...params, required, ...(required && { min: 0 }) });
const boolean = (required = false) => (params) => tables.createBooleanColumn({ ...params, required });
const enumOf = (elements, required = false) => (params) => tables.createEnumColumn({ ...params, elements, required });
const STORED_STATUSES = ['learning', 'to_review', 'known'];

await ensureTable(CARD_PROGRESS_TABLE_ID, 'Card progress', [Permission.create(Role.users())]);
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'userId', varchar(MAX_ID, true));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'cardId', varchar(MAX_ID, true));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'status', enumOf(STORED_STATUSES, true));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'correctStreak', integer(true));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'rightCount', integer(true));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'wrongCount', integer(true));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'lastSessionId', varchar(MAX_ID));
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'lastReviewedAt', bigint());
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'knownAt', bigint());
await ensureColumn(CARD_PROGRESS_TABLE_ID, 'updatedAt', bigint(true));
await waitForColumns(CARD_PROGRESS_TABLE_ID);
// The review-stats function counts a learner's cards still to remember.
await ensureIndex(CARD_PROGRESS_TABLE_ID, 'by_user_status', TablesDBIndexType.Key, ['userId', 'status']);
await ensureIndex(CARD_PROGRESS_TABLE_ID, 'by_user_updated', TablesDBIndexType.Key, ['userId', 'updatedAt'], [OrderBy.Asc, OrderBy.Desc]);

await ensureTable(REVIEW_EVENTS_TABLE_ID, 'Review events', [Permission.create(Role.users())]);
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'userId', varchar(MAX_ID, true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'cardId', varchar(MAX_ID, true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'result', enumOf(['right', 'left', 'reset'], true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'sessionId', varchar(MAX_ID, true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'statusAfter', enumOf(STORED_STATUSES, true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'becameKnown', boolean(true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'day', varchar(10, true));
await ensureColumn(REVIEW_EVENTS_TABLE_ID, 'createdAt', bigint(true));
await waitForColumns(REVIEW_EVENTS_TABLE_ID);
await ensureIndex(REVIEW_EVENTS_TABLE_ID, 'by_user_created', TablesDBIndexType.Key, ['userId', 'createdAt'], [OrderBy.Asc, OrderBy.Desc]);

// Written only by the review-stats function (with the function's key), so
// signed-in users get no table permission at all. Each row is readable by its owner.
await ensureTable(DAILY_STATS_TABLE_ID, 'Daily stats', []);
await ensureColumn(DAILY_STATS_TABLE_ID, 'userId', varchar(MAX_ID, true));
await ensureColumn(DAILY_STATS_TABLE_ID, 'day', varchar(10, true));
await ensureColumn(DAILY_STATS_TABLE_ID, 'reviewed', integer(true));
await ensureColumn(DAILY_STATS_TABLE_ID, 'remembered', integer(true));
await ensureColumn(DAILY_STATS_TABLE_ID, 'forgotten', integer(true));
await ensureColumn(DAILY_STATS_TABLE_ID, 'becameKnown', integer(true));
await ensureColumn(DAILY_STATS_TABLE_ID, 'toRememberAtEnd', integer(true));
await waitForColumns(DAILY_STATS_TABLE_ID);
await ensureIndex(DAILY_STATS_TABLE_ID, 'by_user_day', TablesDBIndexType.Key, ['userId', 'day']);

await ensureTable(USER_SETTINGS_TABLE_ID, 'User settings', [Permission.create(Role.users())]);
await ensureColumn(USER_SETTINGS_TABLE_ID, 'reminderEnabled', boolean(true));
await ensureColumn(USER_SETTINGS_TABLE_ID, 'reminderWeekday', integer(true));
await ensureColumn(USER_SETTINGS_TABLE_ID, 'reminderTime', varchar(5, true));
await ensureColumn(USER_SETTINGS_TABLE_ID, 'timezone', varchar(MAX_ID, true));
await ensureColumn(USER_SETTINGS_TABLE_ID, 'reminderPromptShown', boolean(true));
await ensureColumn(USER_SETTINGS_TABLE_ID, 'updatedAt', bigint(true));
await waitForColumns(USER_SETTINGS_TABLE_ID);

await ensureTable(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'Web push subscriptions', [Permission.create(Role.users())]);
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'userId', varchar(MAX_ID, true));
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'endpoint', varchar(MAX_URL, true));
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'p256dh', varchar(255, true));
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'auth', varchar(255, true));
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'locale', varchar(16, true));
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'lastSentOccurrence', varchar(32));
await ensureColumn(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'updatedAt', bigint(true));
await waitForColumns(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID);
await ensureIndex(WEB_PUSH_SUBSCRIPTIONS_TABLE_ID, 'by_user', TablesDBIndexType.Key, ['userId']);

// ---------------------------------------------------------------- Functions
// review-stats adds each saved swipe to the learner's daily totals.
// delete-account deletes a learner's data and account, run by the learner.
// The free plan allows two functions: these two. Each is deployed when it has
// no deployment yet, or again with `npm run appwrite:setup -- --deploy-function`.
// The key needs the functions.write scope.

const functions = new Functions(client);

/** Creates the function if missing, sets its endpoint variable, and uploads its code when needed. */
const deployFunction = async ({ functionId, name, folder, eventNames, execute, scopes, interval }) => {
  const settings = { functionId, name, runtime: Runtime.Node22, entrypoint: 'src/main.js', commands: 'npm install', execute,
    timeout: interval ? 300 : 30, scopes, ...(interval && { interval }) };

  let current = null;
  try {
    current = await functions.get({ functionId });
    console.log(`= function ${functionId} (already there)`);
  } catch (error) {
    if (!isMissing(error)) throw error;
  }
  if (!current) {
    // The event name of TablesDB rows changed between Appwrite versions: the first one Appwrite accepts is kept.
    const candidates = eventNames.length > 0 ? eventNames.map((eventName) => [eventName]) : [[]];
    for (const events of candidates) {
      try {
        current = await functions.create({ ...settings, events });
        console.log(`+ function ${functionId}${events.length > 0 ? ` on ${events[0]}` : ''}`);
        break;
      } catch (error) {
        if (!(error instanceof AppwriteException && error.code === 400 && candidates.length > 1)) throw error;
      }
    }
    if (!current) throw new Error(`Appwrite refused the events of ${functionId}. Check the event list in the console.`);
  }

  if (current && ((interval && current.interval !== interval) || execute.some((permission) => !current.execute.includes(permission))))
    await functions.update({ functionId, name, ...(interval && { interval }), execute, timeout: interval ? 300 : 30 });

  try {
    // Variable ids are unique in the whole project, so each function gets its own.
    await functions.createVariable({ functionId, variableId: `${functionId}-endpoint`, key: 'APPWRITE_ENDPOINT', value: APPWRITE_ENDPOINT });
    console.log(`+ ${functionId} variable APPWRITE_ENDPOINT`);
  } catch (error) {
    if (!isConflict(error)) throw error;
    // Already there, maybe under an id Appwrite chose: found by its key.
    const { variables } = await functions.listVariables({ functionId });
    const existing = variables.find((variable) => variable.key === 'APPWRITE_ENDPOINT');
    if (existing) await functions.updateVariable({ functionId, variableId: existing.$id, value: APPWRITE_ENDPOINT });
  }

  if (functionId === 'review-stats') {
    for (const [key, value] of Object.entries({
      WEB_PUSH_PUBLIC_KEY: process.env.WEB_PUSH_PUBLIC_KEY,
      WEB_PUSH_PRIVATE_KEY: process.env.WEB_PUSH_PRIVATE_KEY,
      WEB_PUSH_CONTACT: process.env.WEB_PUSH_CONTACT,
    })) {
      if (!value) continue;
      const { variables } = await functions.listVariables({ functionId });
      const existing = variables.find((variable) => variable.key === key);
      if (existing) await functions.updateVariable({ functionId, variableId: existing.$id, value, secret: key === 'WEB_PUSH_PRIVATE_KEY' });
      else await functions.createVariable({ functionId, variableId: `review-stats-${key.toLowerCase().replaceAll('_', '-')}`, key, value, secret: key === 'WEB_PUSH_PRIVATE_KEY' });
    }
  }

  if (current.deploymentId && !process.argv.includes('--deploy-function')) {
    console.log(`= ${functionId} deployment (already live, pass --deploy-function to upload the code again)`);
    return;
  }
  const archive = join(tmpdir(), `${functionId}-${Date.now()}.tar.gz`);
  // Windows' own tar: the GNU tar of Git Bash reads "C:" in a path as a remote host.
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  execFileSync(tar, ['-czf', archive, '-C', join(ROOT, 'functions', folder), 'package.json', 'src']);
  await functions.createDeployment({ functionId, code: InputFile.fromPath(archive, `${functionId}.tar.gz`), activate: true });
  rmSync(archive, { force: true });
  console.log(`+ ${functionId} deployment uploaded (Appwrite builds it in about a minute)`);
};

const FUNCTIONS = [
  {
    functionId: 'review-stats',
    name: 'Review stats',
    folder: 'review-stats',
    eventNames: [`databases.${DATABASE_ID}.tables.${REVIEW_EVENTS_TABLE_ID}.rows.*.create`, `tablesdb.${DATABASE_ID}.tables.${REVIEW_EVENTS_TABLE_ID}.rows.*.create`],
    // Signed-in learners also call it with bounded CSV batches.
    execute: [Role.users()],
    scopes: [ProjectKeyScopes.RowsRead, ProjectKeyScopes.RowsWrite],
    interval: 60,
  },
  {
    functionId: 'delete-account',
    name: 'Delete account',
    folder: 'delete-account',
    eventNames: [],
    // Called by signed-in learners, each for their own account.
    execute: [Role.users()],
    scopes: [ProjectKeyScopes.RowsRead, ProjectKeyScopes.RowsWrite, ProjectKeyScopes.UsersRead, ProjectKeyScopes.UsersWrite],
  },
];

for (const config of FUNCTIONS) {
  try {
    await deployFunction(config);
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) {
      console.error(`! ${config.functionId} not deployed: the API key needs the functions.write scope (${error.message}).`);
    } else {
      throw error;
    }
  }
}

console.log('Done. Next: turn on Google sign-in and add the platforms in the Appwrite console (see README).');
