import { isIP } from 'node:net';
import { AppwriteException, Query } from 'node-appwrite';
import webPush from 'web-push';
import { occurrenceAt } from './schedule.js';

const DATABASE_ID = 'dunkey';
const SUBSCRIPTIONS = 'web_push_subscriptions';
const SETTINGS = 'user_settings';
const PROGRESS = 'card_progress';

const safeEndpoint = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !isIP(url.hostname) && !url.hostname.endsWith('.local') && url.hostname !== 'localhost';
  } catch { return false; }
};

const message = (locale, count) => {
  if (locale?.startsWith('fr')) return { title: 'Révision de la semaine', body: `Tu as ${count} mot${count > 1 ? 's' : ''} à réviser. Yalla !` };
  if (locale?.startsWith('ar')) return { title: 'المراجعة الأسبوعية', body: `لديك ${count} كلمات للمراجعة. يلا!` };
  return { title: 'Weekly review', body: `You have ${count} word${count > 1 ? 's' : ''} to review. Yalla!` };
};

export async function sendReminders(tables, now = Date.now(), log = () => {}) {
  const publicKey = process.env.WEB_PUSH_PUBLIC_KEY;
  const privateKey = process.env.WEB_PUSH_PRIVATE_KEY;
  const contact = process.env.WEB_PUSH_CONTACT;
  if (!publicKey || !privateKey || !contact) return { skipped: 'Web Push keys are not configured.' };
  webPush.setVapidDetails(contact, publicKey, privateKey);
  const settingsByUser = new Map();
  const countByUser = new Map();
  let cursor = null;
  let sent = 0;
  const stale = [];
  do {
    const page = await tables.listRows({ databaseId: DATABASE_ID, tableId: SUBSCRIPTIONS,
      queries: [Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : [])] });
    for (const row of page.rows) {
      if (!safeEndpoint(row.endpoint)) continue;
      if (!settingsByUser.has(row.userId)) {
        try { settingsByUser.set(row.userId, await tables.getRow({ databaseId: DATABASE_ID, tableId: SETTINGS, rowId: row.userId })); }
        catch (error) { if (!(error instanceof AppwriteException && error.code === 404)) throw error; settingsByUser.set(row.userId, null); }
      }
      const settings = settingsByUser.get(row.userId);
      if (!settings?.reminderEnabled) continue;
      const occurrence = occurrenceAt(now, settings);
      if (!occurrence || row.lastSentOccurrence === occurrence) continue;
      if (!countByUser.has(row.userId)) {
        const result = await tables.listRows({ databaseId: DATABASE_ID, tableId: PROGRESS,
          queries: [Query.equal('userId', row.userId), Query.equal('status', 'to_review'), Query.limit(1)] });
        countByUser.set(row.userId, result.total);
      }
      const count = countByUser.get(row.userId);
      if (count <= 0) continue;
      try {
        await webPush.sendNotification({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          JSON.stringify({ ...message(row.locale, count), url: '/?study=weekly' }));
        await tables.updateRow({ databaseId: DATABASE_ID, tableId: SUBSCRIPTIONS, rowId: row.$id,
          data: { lastSentOccurrence: occurrence, updatedAt: Date.now() } });
        sent += 1;
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          stale.push(row.$id);
        } else log(`Web reminder failed for subscription ${row.$id}: ${error.message}`);
      }
    }
    cursor = page.rows.length === 100 ? page.rows.at(-1).$id : null;
  } while (cursor);
  for (const rowId of stale) await tables.deleteRow({ databaseId: DATABASE_ID, tableId: SUBSCRIPTIONS, rowId });
  return { sent };
}
