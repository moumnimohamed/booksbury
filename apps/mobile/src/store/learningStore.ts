import type { RemoteUserSettings } from '@booksbury/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isAppwriteConfigured } from '@/services/appwrite/appwrite';
import { writeOutboxItem } from '@/services/appwrite/learningSync';
import { storageKey } from '@/services/storage/keyValueStore';
import { useAuthStore } from '@/store/authStore';
import { useRewardStore } from '@/store/rewardStore';
import { applySwipe, mergeRemoteProgress, sendBackToLearning, type CardProgress, type ProgressChange, type SwipeResult } from '@/utils/learning';
import { enqueue, markDone, markFailed, MAX_REFUSED_ATTEMPTS, nextWakeAt, outcomeOf, readyItems, type OutboxItem, type OutboxKind } from '@/utils/outbox';
import { dayKey } from '@/utils/rewards';

/** The weekly reminder, as the learner set it. */
export type ReminderSettings = {
  isEnabled: boolean;
  /** 1 = Monday ... 7 = Sunday. */
  weekday: number;
  /** `HH:MM`, 24-hour. */
  time: string;
  /** The popup after the first finished session was shown. */
  isPromptShown: boolean;
  updatedAt: number;
};

type LearningState = {
  /** Progress by card id. A card without progress is new. */
  progress: Record<string, CardProgress>;
  /** Writes waiting for Appwrite, oldest first. */
  outbox: OutboxItem[];
  reminder: ReminderSettings;
  /** The learner's local day (`YYYY-MM-DD`) of the last card swipe, or `null` before the first. Dunkey's mood on Home reads it. */
  lastStudyDay: string | null;
  /** Not persisted: a flush is sending the queue. */
  isFlushing: boolean;
};

type LearningActions = {
  /**
   * Saves a swipe on the phone at once, queues it for Appwrite and awards
   * the review XP. `null` when the card was already swiped in this session.
   */
  swipe: (cardId: string, result: SwipeResult, sessionId: string) => ProgressChange | null;
  /** Sends a known word back to learning, from the words gained. */
  sendBack: (cardId: string) => void;
  /** Forgets the progress of a deleted card. */
  forget: (cardId: string) => void;
  setReminder: (changes: Partial<Omit<ReminderSettings, 'updatedAt'>>) => void;
  /** Merges the account's progress and settings, read at sign-in. */
  mergeRemote: (progress: CardProgress[], settings: RemoteUserSettings | null) => void;
  /** Sends the queued writes that are due. Safe to call often. */
  flush: () => Promise<void>;
  /** Signing out: the progress belongs to the account. */
  clear: () => void;
};

const DEFAULT_REMINDER: ReminderSettings = { isEnabled: false, weekday: 7, time: '19:00', isPromptShown: false, updatedAt: 0 };

const randomPart = (): string => Math.random().toString(36).slice(2, 8);

/** Appwrite ids: up to 36 characters, starting with a letter. */
export const newSessionId = (): string => `s_${Date.now().toString(36)}_${randomPart()}`;
const newEventId = (now: number): string => `ev_${now.toString(36)}_${randomPart()}`;

const queueItem = (kind: OutboxKind, rowId: string, payload: unknown, now: number): OutboxItem => ({
  id: `${kind}_${now.toString(36)}_${randomPart()}`,
  kind,
  rowId,
  payload,
  attempts: 0,
  nextAttemptAt: now,
});

const timezone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

const toRemoteSettings = (reminder: ReminderSettings): RemoteUserSettings => ({
  reminderEnabled: reminder.isEnabled,
  reminderWeekday: reminder.weekday,
  reminderTime: reminder.time,
  timezone: timezone(),
  reminderPromptShown: reminder.isPromptShown,
  updatedAt: reminder.updatedAt,
});

let wakeTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * The swipe review's state: each card's progress, the reminder, and the queue
 * of writes for Appwrite. Every change is saved here first (optimistic), so a
 * swipe made offline is sent later and never lost. The rules themselves are
 * in src/utils/learning.ts.
 */
export const useLearningStore = create<LearningState & LearningActions>()(
  persist(
    (set, get) => {
      const queue = (items: OutboxItem[]): void => {
        set((state) => ({ outbox: items.reduce(enqueue, state.outbox) }));
      };

      const saveChange = ({ progress, event }: ProgressChange): void => {
        const now = event.createdAt;
        set((state) => ({ progress: { ...state.progress, [progress.cardId]: progress } }));
        // Progress first: the review-stats function, run by the event, then counts this card's new status.
        queue([queueItem('progress', progress.cardId, progress, now), queueItem('event', newEventId(now), event, now)]);
        void get().flush();
      };

      /** Tries the queue again when its next item is due. */
      const scheduleWake = (): void => {
        if (wakeTimer) clearTimeout(wakeTimer);
        const wakeAt = nextWakeAt(get().outbox);
        if (wakeAt === null) return;
        wakeTimer = setTimeout(() => {
          void get().flush();
        }, Math.max(0, wakeAt - Date.now()));
      };

      return {
        progress: {},
        outbox: [],
        reminder: DEFAULT_REMINDER,
        lastStudyDay: null,
        isFlushing: false,

        swipe: (cardId, result, sessionId) => {
          const now = Date.now();
          const change = applySwipe(get().progress[cardId], cardId, result, { now, sessionId, day: dayKey(now) });
          if (!change) return null;
          saveChange(change);
          set({ lastStudyDay: dayKey(now) });
          useRewardStore.getState().award('review');
          return change;
        },

        sendBack: (cardId) => {
          const now = Date.now();
          saveChange(sendBackToLearning(get().progress[cardId], cardId, { now, day: dayKey(now) }));
        },

        forget: (cardId) => {
          if (!get().progress[cardId]) return;
          const { [cardId]: _removed, ...rest } = get().progress;
          set({ progress: rest });
          queue([queueItem('deleteProgress', cardId, null, Date.now())]);
          void get().flush();
        },

        setReminder: (changes) => {
          const now = Date.now();
          const reminder = { ...get().reminder, ...changes, updatedAt: now };
          set({ reminder });
          const uid = useAuthStore.getState().user?.uid;
          if (uid) {
            queue([queueItem('settings', uid, toRemoteSettings(reminder), now)]);
            void get().flush();
          }
        },

        mergeRemote: (remoteProgress, settings) => {
          const now = Date.now();
          const pending = new Set(get().outbox.flatMap((item) => (item.kind === 'progress' || item.kind === 'deleteProgress' ? [item.rowId] : [])));
          const { progress, toSend } = mergeRemoteProgress(get().progress, remoteProgress, pending);
          // A swipe on another phone counts as studying here too.
          const lastReviewedAt = Object.values(progress).reduce((latest, card) => Math.max(latest, card.lastReviewedAt ?? 0), 0);
          const remoteStudyDay = lastReviewedAt > 0 ? dayKey(lastReviewedAt) : null;
          const localStudyDay = get().lastStudyDay;
          const lastStudyDay = remoteStudyDay !== null && (localStudyDay === null || remoteStudyDay > localStudyDay) ? remoteStudyDay : localStudyDay;
          set({ progress, lastStudyDay });
          const resend = toSend.map((cardId) => queueItem('progress', cardId, progress[cardId], now));

          const local = get().reminder;
          if (settings && settings.updatedAt >= local.updatedAt) {
            set({
              reminder: {
                isEnabled: settings.reminderEnabled,
                weekday: settings.reminderWeekday,
                time: settings.reminderTime,
                isPromptShown: settings.reminderPromptShown,
                updatedAt: settings.updatedAt,
              },
            });
          } else if (local.updatedAt > 0) {
            const uid = useAuthStore.getState().user?.uid;
            if (uid) resend.push(queueItem('settings', uid, toRemoteSettings(local), now));
          }
          queue(resend);
          void get().flush();
        },

        flush: async () => {
          const uid = useAuthStore.getState().user?.uid;
          if (!uid || !isAppwriteConfigured || get().isFlushing) return;
          set({ isFlushing: true });
          try {
            for (;;) {
              const next = readyItems(get().outbox, Date.now())[0];
              if (!next) break;
              const outcome = outcomeOf(next.kind, await writeOutboxItem(uid, next));
              if (outcome === 'done' || (outcome === 'refused' && next.attempts + 1 >= MAX_REFUSED_ATTEMPTS)) {
                set((state) => ({ outbox: markDone(state.outbox, next.id) }));
                continue;
              }
              set((state) => ({ outbox: markFailed(state.outbox, next.id, Date.now()) }));
              // Offline or a passing server error: the rest of the queue waits for the retry too.
              if (outcome === 'retry') break;
            }
          } finally {
            set({ isFlushing: false });
            scheduleWake();
          }
        },

        clear: () => {
          if (wakeTimer) clearTimeout(wakeTimer);
          set({ progress: {}, outbox: [], reminder: DEFAULT_REMINDER, lastStudyDay: null, isFlushing: false });
        },
      };
    },
    {
      name: storageKey('learning'),
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ progress, outbox, reminder, lastStudyDay }) => ({ progress, outbox, reminder, lastStudyDay }),
    },
  ),
);
