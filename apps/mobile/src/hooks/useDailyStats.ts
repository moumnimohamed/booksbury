import type { RemoteDailyStats } from '@booksbury/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { i18n } from '@/i18n/i18n';
import { fetchDailyStats } from '@/services/appwrite/learningSync';
import { useAuthStore } from '@/store/authStore';
import { errorMessage } from '@/utils/errors';

type DailyStatsState = {
  /** The daily totals from `fromDay` on, or `null` while they load (or when signed out). */
  dailyRows: RemoteDailyStats[] | null;
  statsError: string | null;
};

/**
 * The learner's daily totals (kept by the review-stats function), read again
 * each time the screen comes back into view: a session may have just ended.
 */
export const useDailyStats = (fromDay: string): DailyStatsState => {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const [dailyRows, setDailyRows] = useState<RemoteDailyStats[] | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      let isActive = true;
      fetchDailyStats(uid, fromDay)
        .then((rows) => {
          if (!isActive) return;
          setDailyRows(rows);
          setStatsError(null);
        })
        .catch((error: unknown) => {
          if (isActive) setStatsError(errorMessage(error, i18n.t('stats.loadError')));
        });
      return () => {
        isActive = false;
      };
    }, [uid, fromDay]),
  );

  return { dailyRows, statsError };
};
