import {
  CARD_PROGRESS_TABLE_ID,
  DAILY_STATS_TABLE_ID,
  DATABASE_ID,
  REVIEW_EVENTS_TABLE_ID,
  USER_SETTINGS_TABLE_ID,
  type RemoteCardProgress,
  type RemoteDailyStats,
  type RemoteUserSettings,
} from '@booksbury/shared';
import { AppwriteException, Permission, Query, Role, type Models } from 'react-native-appwrite';

import type { CardProgress } from '@/utils/learning';
import type { OutboxItem } from '@/utils/outbox';

import { appwriteTables } from './appwrite';

/**
 * The learning data in Appwrite: card progress, the review history, the
 * reminder settings (written through the phone's queue) and the daily stats
 * (written by the review-stats function, only read here).
 */

/** Rows per request when reading a whole table. */
const PAGE_SIZE = 100;

const ownerPermissions = (uid: string): string[] => [Permission.read(Role.user(uid)), Permission.update(Role.user(uid)), Permission.delete(Role.user(uid))];

/** The HTTP status of a failed call, or `null` when the network failed. */
const httpCodeOf = (error: unknown): number | null => (error instanceof AppwriteException && error.code > 0 ? error.code : null);

/**
 * Sends one queued write. Resolves with the HTTP status (2xx when saved), or
 * `null` when the network failed. The queue decides what that means
 * (`outcomeOf` in src/utils/outbox.ts).
 */
export const writeOutboxItem = async (uid: string, item: OutboxItem): Promise<number | null> => {
  try {
    switch (item.kind) {
      case 'event':
        // History is append only: the owner can read it, nobody can change it.
        await appwriteTables.createRow({
          databaseId: DATABASE_ID,
          tableId: REVIEW_EVENTS_TABLE_ID,
          rowId: item.rowId,
          data: { ...(item.payload as object), userId: uid },
          permissions: [Permission.read(Role.user(uid))],
        });
        break;
      case 'progress':
        await appwriteTables.upsertRow({
          databaseId: DATABASE_ID,
          tableId: CARD_PROGRESS_TABLE_ID,
          rowId: item.rowId,
          data: { ...(item.payload as object), userId: uid },
          permissions: ownerPermissions(uid),
        });
        break;
      case 'deleteProgress':
        await appwriteTables.deleteRow({ databaseId: DATABASE_ID, tableId: CARD_PROGRESS_TABLE_ID, rowId: item.rowId });
        break;
      case 'settings':
        await appwriteTables.upsertRow({
          databaseId: DATABASE_ID,
          tableId: USER_SETTINGS_TABLE_ID,
          rowId: uid,
          data: item.payload as RemoteUserSettings,
          permissions: ownerPermissions(uid),
        });
        break;
    }
    return 200;
  } catch (error) {
    return httpCodeOf(error);
  }
};

type ProgressRow = Models.Row & RemoteCardProgress;

/** Every card progress of the signed-in learner. */
export const fetchAllProgress = async (uid: string): Promise<CardProgress[]> => {
  const rows: ProgressRow[] = [];
  for (;;) {
    const cursor = rows.at(-1)?.$id;
    const page = await appwriteTables.listRows<ProgressRow>({
      databaseId: DATABASE_ID,
      tableId: CARD_PROGRESS_TABLE_ID,
      queries: [Query.equal('userId', uid), Query.limit(PAGE_SIZE), ...(cursor ? [Query.cursorAfter(cursor)] : [])],
      total: false,
    });
    rows.push(...page.rows);
    if (page.rows.length < PAGE_SIZE) break;
  }
  return rows.map((row) => ({
    cardId: row.cardId,
    status: row.status,
    correctStreak: row.correctStreak,
    rightCount: row.rightCount,
    wrongCount: row.wrongCount,
    lastSessionId: row.lastSessionId ?? null,
    lastReviewedAt: row.lastReviewedAt ?? null,
    knownAt: row.knownAt ?? null,
    updatedAt: row.updatedAt,
  }));
};

type SettingsRow = Models.Row & RemoteUserSettings;

/** The learner's reminder settings, or `null` when they never saved any. */
export const fetchSettings = async (uid: string): Promise<RemoteUserSettings | null> => {
  try {
    const row = await appwriteTables.getRow<SettingsRow>({ databaseId: DATABASE_ID, tableId: USER_SETTINGS_TABLE_ID, rowId: uid });
    return {
      reminderEnabled: row.reminderEnabled,
      reminderWeekday: row.reminderWeekday,
      reminderTime: row.reminderTime,
      timezone: row.timezone,
      reminderPromptShown: row.reminderPromptShown,
      updatedAt: row.updatedAt,
    };
  } catch (error) {
    if (httpCodeOf(error) === 404) return null;
    throw error;
  }
};

type DailyStatsRow = Models.Row & RemoteDailyStats;

/** The learner's daily stats from `fromDay` (`YYYY-MM-DD`) on, oldest first. */
export const fetchDailyStats = async (uid: string, fromDay: string): Promise<RemoteDailyStats[]> => {
  const rows: DailyStatsRow[] = [];
  for (;;) {
    const cursor = rows.at(-1)?.$id;
    const page = await appwriteTables.listRows<DailyStatsRow>({
      databaseId: DATABASE_ID,
      tableId: DAILY_STATS_TABLE_ID,
      queries: [
        Query.equal('userId', uid),
        Query.greaterThanEqual('day', fromDay),
        Query.orderAsc('day'),
        Query.limit(PAGE_SIZE),
        ...(cursor ? [Query.cursorAfter(cursor)] : []),
      ],
      total: false,
    });
    rows.push(...page.rows);
    if (page.rows.length < PAGE_SIZE) break;
  }
  return rows.map(({ userId, day, reviewed, remembered, forgotten, becameKnown, toRememberAtEnd }) => ({
    userId,
    day,
    reviewed,
    remembered,
    forgotten,
    becameKnown,
    toRememberAtEnd,
  }));
};
