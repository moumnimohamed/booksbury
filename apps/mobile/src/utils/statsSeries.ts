/**
 * The Stats screen's charts, built from the daily totals the review-stats
 * function keeps (one row per day). Pure, so it is tested on its own
 * (tests/statsSeries.test.mjs). Days are the learner's local `YYYY-MM-DD`,
 * compared as text and counted in UTC, so no time zone shifts them.
 */

export type StatsPeriod = 'week' | 'month' | 'year';

export type DayTotals = { day: string; becameKnown: number; toRememberAtEnd: number };

export type StatsBucket = {
  /** First day of the bucket. */
  start: string;
  /** Last day of the bucket. */
  end: string;
  label: string;
  /** Words that became known in the bucket. */
  becameKnown: number;
  /** Words still to remember at the end of the bucket, or `null` before any swipe. */
  toRemember: number | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Weeks shown in the month view, the current one last. */
const WEEKS_IN_MONTH_VIEW = 5;
const MONTHS_IN_YEAR_VIEW = 12;

const toUtc = (day: string): number => {
  const [year, month, date] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date);
};

const fromUtc = (ms: number): string => {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
};

export const addDays = (day: string, count: number): string => fromUtc(toUtc(day) + count * DAY_MS);

/** 0 for Monday ... 6 for Sunday. */
const weekdayIndex = (day: string): number => (new Date(toUtc(day)).getUTCDay() + 6) % 7;

const monthStart = (year: number, monthIndex: number): string => fromUtc(Date.UTC(year, monthIndex, 1));
const monthEnd = (year: number, monthIndex: number): string => fromUtc(Date.UTC(year, monthIndex + 1, 0));

type BucketRange = Pick<StatsBucket, 'start' | 'end' | 'label'>;

/** The buckets of a period ending today: 7 days, 5 weeks (Monday to Sunday) or 12 months. */
export const periodRanges = (period: StatsPeriod, today: string): BucketRange[] => {
  if (period === 'week') {
    return Array.from({ length: 7 }, (_, index) => {
      const day = addDays(today, index - 6);
      return { start: day, end: day, label: WEEKDAY_SHORT[weekdayIndex(day)] };
    });
  }
  if (period === 'month') {
    const thisMonday = addDays(today, -weekdayIndex(today));
    return Array.from({ length: WEEKS_IN_MONTH_VIEW }, (_, index) => {
      const monday = addDays(thisMonday, (index - (WEEKS_IN_MONTH_VIEW - 1)) * 7);
      const date = new Date(toUtc(monday));
      return { start: monday, end: addDays(monday, 6), label: `${date.getUTCDate()} ${MONTH_SHORT[date.getUTCMonth()]}` };
    });
  }
  const [year, month] = today.split('-').map(Number);
  return Array.from({ length: MONTHS_IN_YEAR_VIEW }, (_, index) => {
    const monthIndex = month - 1 + index - (MONTHS_IN_YEAR_VIEW - 1);
    const date = new Date(Date.UTC(year, monthIndex, 1));
    return { start: monthStart(year, monthIndex), end: monthEnd(year, monthIndex), label: MONTH_SHORT[date.getUTCMonth()] };
  });
};

/** The first day any period needs: the stats are read from there once, for all three views. */
export const firstStatsDay = (today: string): string => periodRanges('year', today)[0].start;

/**
 * The buckets of a period with their totals. `rows` are the daily totals,
 * any order. The words still to remember carry over days without swipes:
 * each bucket takes the last count at or before its end.
 */
export const buildBuckets = (rows: readonly DayTotals[], period: StatsPeriod, today: string): StatsBucket[] => {
  const sorted = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  return periodRanges(period, today).map((range) => {
    let becameKnown = 0;
    let toRemember: number | null = null;
    for (const row of sorted) {
      if (row.day > range.end) break;
      toRemember = row.toRememberAtEnd;
      if (row.day >= range.start) becameKnown += row.becameKnown;
    }
    return { ...range, becameKnown, toRemember };
  });
};

/**
 * The to-remember line, with no holes: buckets before the first swipe take
 * the first known count, and with no data at all the line stays at `current`.
 */
export const fillTrend = (values: readonly (number | null)[], current: number): number[] => {
  const first = values.find((value): value is number => value !== null) ?? current;
  let last = first;
  return values.map((value) => {
    if (value !== null) last = value;
    return value ?? last;
  });
};
