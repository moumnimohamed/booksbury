// review-stats: runs each time a swipe is saved (a review_events row is
// created) and adds it to that learner's totals of the day in daily_stats.
// Appwrite has no group-by, so the Stats screen reads these daily rows
// instead of counting every swipe.
//
// Exactly once: the event fires once per created row, and a retry from the
// phone of a swipe already saved is refused (409) and fires nothing.
//
// The ids mirror packages/shared/src/schema.ts. Deployed by scripts/setup-appwrite.mjs.

import { AppwriteException, Client, Permission, Query, Role, TablesDB } from 'node-appwrite';
import { sendReminders } from './reminders.js';
import { importCsvBatch } from './importCsv.js';

const DATABASE_ID = 'dunkey';
const DAILY_STATS_TABLE_ID = 'daily_stats';
const CARD_PROGRESS_TABLE_ID = 'card_progress';

const isConflict = (error) => error instanceof AppwriteException && error.code === 409;

export default async ({ req, res, log, error }) => {
  if (req.headers['x-appwrite-trigger'] === 'schedule') {
    const client = new Client().setEndpoint(process.env.APPWRITE_ENDPOINT || process.env.APPWRITE_FUNCTION_API_ENDPOINT)
      .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID).setKey(req.headers['x-appwrite-key'] ?? '');
    try { return res.json(await sendReminders(new TablesDB(client), Date.now(), error)); }
    catch (failure) { error(`reminder schedule failed: ${failure instanceof Error ? failure.message : String(failure)}`); return res.json({ ok: false }, 500); }
  }
  if (req.headers['x-appwrite-trigger'] !== 'event' && req.bodyJson?.kind === 'csv-import') {
    const client = new Client().setEndpoint(process.env.APPWRITE_ENDPOINT || process.env.APPWRITE_FUNCTION_API_ENDPOINT)
      .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID).setKey(req.headers['x-appwrite-key'] ?? '');
    try {
      const result = await importCsvBatch(req, new TablesDB(client));
      return res.json(result.body, result.status);
    } catch (failure) {
      error(`csv import failed: ${failure instanceof Error ? failure.message : String(failure)}`);
      return res.json({ savedIds: [], error: 'Could not import cards.' }, 500);
    }
  }
  if (req.headers['x-appwrite-trigger'] !== 'event') return res.json({ error: 'Unsupported execution.' }, 403);
  const event = req.bodyJson ?? {};
  const { userId, day, result, becameKnown } = event;
  if (typeof userId !== 'string' || typeof day !== 'string' || typeof result !== 'string') {
    log('Not a review event, skipped.');
    return res.json({ ok: false, skipped: true });
  }

  const client = new Client()
    // APPWRITE_ENDPOINT is set by the setup script, APPWRITE_FUNCTION_API_ENDPOINT by Appwrite itself.
    .setEndpoint(process.env.APPWRITE_ENDPOINT || process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    // A key made for this execution, with the scopes set on the function.
    .setKey(req.headers['x-appwrite-key'] ?? '');
  const tables = new TablesDB(client);
  const rowId = `${userId}_${day.replaceAll('-', '')}`;
  const table = { databaseId: DATABASE_ID, tableId: DAILY_STATS_TABLE_ID, rowId };

  try {
    // The day's row, created on its first swipe. Only its learner may read it.
    try {
      await tables.createRow({
        ...table,
        data: { userId, day, reviewed: 0, remembered: 0, forgotten: 0, becameKnown: 0, toRememberAtEnd: 0 },
        permissions: [Permission.read(Role.user(userId))],
      });
    } catch (createError) {
      if (!isConflict(createError)) throw createError;
    }

    // Atomic increments: two swipes at the same moment both count.
    const increment = (column) => tables.incrementRowColumn({ ...table, column, value: 1 });
    if (result !== 'reset') await increment('reviewed');
    if (result === 'right') await increment('remembered');
    if (result === 'left') await increment('forgotten');
    if (becameKnown === true) await increment('becameKnown');

    // Cards still to remember after this swipe: learning or to review.
    const { total } = await tables.listRows({
      databaseId: DATABASE_ID,
      tableId: CARD_PROGRESS_TABLE_ID,
      queries: [Query.equal('userId', userId), Query.equal('status', ['learning', 'to_review']), Query.limit(1)],
    });
    await tables.updateRow({ ...table, data: { toRememberAtEnd: total } });

    return res.json({ ok: true, day, toRememberAtEnd: total });
  } catch (failure) {
    error(`review-stats failed for ${rowId}: ${failure instanceof Error ? failure.message : String(failure)}`);
    return res.json({ ok: false }, 500);
  }
};
