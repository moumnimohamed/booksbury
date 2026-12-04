// delete-account: run by a signed-in learner from Profile > Delete account.
// Deletes their learning data and then the account itself. Their flashcards
// and pictures are deleted by the app first, with their own session (the
// flashcards table has no owner column, only row permissions).
//
// The learner is the one Appwrite puts in the x-appwrite-user-id header from
// their session: nobody can delete someone else.
//
// The ids mirror packages/shared/src/schema.ts. Deployed by scripts/setup-appwrite.mjs.

import { AppwriteException, Client, Query, TablesDB, Users } from 'node-appwrite';

const DATABASE_ID = 'dunkey';
/** Tables with a `userId` column, emptied for the learner. */
const TABLES_BY_USER = ['card_progress', 'review_events', 'daily_stats'];
const USER_SETTINGS_TABLE_ID = 'user_settings';
const PAGE_SIZE = 100;

const isMissing = (error) => error instanceof AppwriteException && error.code === 404;

export default async ({ req, res, log, error }) => {
  const userId = req.headers['x-appwrite-user-id'];
  if (!userId) {
    return res.json({ ok: false, message: 'Only a signed-in learner can delete their account.' }, 401);
  }

  const client = new Client()
    // APPWRITE_ENDPOINT is set by the setup script, APPWRITE_FUNCTION_API_ENDPOINT by Appwrite itself.
    .setEndpoint(process.env.APPWRITE_ENDPOINT || process.env.APPWRITE_FUNCTION_API_ENDPOINT)
    .setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID)
    // A key made for this execution, with the scopes set on the function.
    .setKey(req.headers['x-appwrite-key'] ?? '');
  const tables = new TablesDB(client);
  const users = new Users(client);

  try {
    for (const tableId of TABLES_BY_USER) {
      let deleted = 0;
      // Always the first page: the rows read are deleted, so the next page moves up.
      for (;;) {
        const { rows } = await tables.listRows({ databaseId: DATABASE_ID, tableId, queries: [Query.equal('userId', userId), Query.limit(PAGE_SIZE)], total: false });
        if (rows.length === 0) break;
        for (const row of rows) await tables.deleteRow({ databaseId: DATABASE_ID, tableId, rowId: row.$id });
        deleted += rows.length;
      }
      log(`${tableId}: ${deleted} rows deleted`);
    }

    await tables.deleteRow({ databaseId: DATABASE_ID, tableId: USER_SETTINGS_TABLE_ID, rowId: userId }).catch((deleteError) => {
      if (!isMissing(deleteError)) throw deleteError;
    });

    // Last: the account itself, with every session.
    await users.delete({ userId });
    log(`account ${userId} deleted`);
    return res.json({ ok: true });
  } catch (failure) {
    error(`delete-account failed for ${userId}: ${failure instanceof Error ? failure.message : String(failure)}`);
    return res.json({ ok: false, message: 'The account could not be deleted.' }, 500);
  }
};
