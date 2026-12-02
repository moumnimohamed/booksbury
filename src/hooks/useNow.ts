import { useEffect, useState } from 'react';

const MINUTE_MS = 60_000;

/**
 * The current time (epoch milliseconds) as state, refreshed every minute.
 * Rendering must stay pure, so components read the clock through this hook
 * instead of calling `Date.now()` while rendering: due cards, streaks and
 * "next image in 4 min" all depend on it.
 */
export const useNow = (refreshMs: number = MINUTE_MS): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), refreshMs);
    return () => clearInterval(timer);
  }, [refreshMs]);

  return now;
};
