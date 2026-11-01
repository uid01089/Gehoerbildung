/**
 * Statistics history domain (REQ-068/069, design.md §5.1): pure day-value
 * bookkeeping — no DOM, no audio, no timer, no storage. The values project the
 * SAME counter events as the session counters (REQ-050/051, A-10): every
 * `roundStarted`/`roundCorrect` effect also increments the day value (F6).
 */

/** One calendar day (local time zone, AA-8) with its round counts. */
export interface StatisticsDay {
  readonly dateKey: string; // "YYYY-MM-DD" by local date (DD-13)
  readonly total: number; // rounds (preset target notes) that day, REQ-050 rule
  readonly correct: number; // rounds whose FIRST attempt was correct, REQ-051 (A-10)
}

/** Cumulative day values; keys are `dateKey`s of `StatisticsDay` entries. */
export type StatisticsData = {
  readonly days: ReadonlyMap<string, StatisticsDay>;
};

/** The empty history: the neutral element for loads, clears and errors. */
export const EMPTY_STATISTICS: StatisticsData = { days: new Map() };

/**
 * Formats a date as `YYYY-MM-DD` in the LOCAL time zone (DD-13, AA-8) — not
 * UTC, so the day flips at local midnight as the user experiences it.
 */
export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Statistics counter events — the same events the game machine emits as
 * `counters` effects (minus `countersReset`, which never touches the
 * history): `roundStarted` opens a round (total + 1), `roundCorrect` marks a
 * first-attempt hit (correct + 1, A-10).
 */
export type StatisticsEvent = 'roundStarted' | 'roundCorrect';

/**
 * Applies one statistics event to the given day and returns a NEW value
 * (immutability, like `advanceCounters`) — a pure projection of the SAME
 * counter events that drive the session counters (F6, §5.1).
 */
export function recordStatisticsEvent(
  data: StatisticsData,
  dateKey: string,
  event: StatisticsEvent,
): StatisticsData {
  const day = data.days.get(dateKey) ?? { dateKey, total: 0, correct: 0 };
  const updatedDay: StatisticsDay =
    event === 'roundStarted'
      ? { ...day, total: day.total + 1 }
      : { ...day, correct: day.correct + 1 };
  if (updatedDay.correct > updatedDay.total) {
    throw new Error(
      `Statistics invariant violated: correct (${updatedDay.correct}) exceeds total (${updatedDay.total})`,
    );
  }
  const days = new Map(data.days);
  days.set(dateKey, updatedDay);
  return { days };
}

/** All stored days sorted ascending by `dateKey`. */
export function sortDays(data: StatisticsData): readonly StatisticsDay[] {
  return [...data.days.values()].sort((a, b) =>
    a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : 0,
  );
}

/** Display window in days (G3, Nutzerentscheid 2026-11-01): the last 30 days. */
export const STATISTICS_WINDOW_DAYS = 30;

/**
 * Drops every day before the 30-day window ending at `todayKey` (G3): the
 * stored history is pruned at save time, so the window applies to storage AND
 * display. Inclusive: `todayKey` itself stays (window covers 30 days).
 * Precondition: `todayKey` is a local calendar date key ("YYYY-MM-DD", always
 * true for core call sites — `localDateKey(clock())`); a foreign value leaves
 * the data unchanged (defensive guard, no silent mis-pruning).
 */
export function pruneToWindow(
  data: StatisticsData,
  todayKey: string,
  windowDays: number = STATISTICS_WINDOW_DAYS,
): StatisticsData {
  if (!isCalendarDateKey(todayKey)) {
    return data;
  }
  const [year, month, day] = todayKey.split('-').map(Number);
  const cutoff = new Date(year, month - 1, day);
  cutoff.setDate(cutoff.getDate() - (windowDays - 1));
  const cutoffKey = localDateKey(cutoff);
  const days = new Map<string, StatisticsDay>();
  for (const [dateKey, value] of data.days) {
    if (dateKey >= cutoffKey) {
      days.set(dateKey, value);
    }
  }
  return { days };
}

/** ISO-8601 week of a local date: Monday-start, week with the first Thursday is KW 1. */
export function isoWeek(date: Date): { year: number; week: number } {
  const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  // ISO weeks start Monday; move to the week's Thursday (Monday offset 0…6).
  thursday.setDate(thursday.getDate() - ((thursday.getDay() + 6) % 7) + 3);
  return computeIsoWeek(thursday);
}

function computeIsoWeek(thursday: Date): { year: number; week: number } {
  const isoYear = thursday.getFullYear();
  const january1 = new Date(isoYear, 0, 1);
  const dayOfYear = Math.round((thursday.getTime() - january1.getTime()) / 86_400_000) + 1;
  return { year: isoYear, week: Math.ceil(dayOfYear / 7) };
}

/** Week key "YYYY-Www" in the ISO week-year (a year's edge days may differ from the calendar year). */
export function weekKeyOfDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const { year: weekYear, week } = isoWeek(new Date(year, month - 1, day));
  return `${weekYear}-W${`${week}`.padStart(2, '0')}`;
}

/** One aggregated week (Nutzerwunsch 2026-11-01, F2): two bars per ISO week. */
export interface StatisticsWeek {
  readonly weekKey: string; // "YYYY-Www" (ISO week-year)
  readonly week: number; // KW number for the German label
  readonly firstDateKey: string; // earliest stored day in this week
  readonly lastDateKey: string; // latest stored day in this week
  readonly total: number;
  readonly correct: number;
}

/**
 * Aggregates the (already windowed, ascending) days into weeks, keeping only
 * weeks that hold data — weeks without data never become phantom bars
 * (REQ-068 AC2 analogue).
 */
export function aggregateWeeks(days: readonly StatisticsDay[]): readonly StatisticsWeek[] {
  const weeks: StatisticsWeek[] = [];
  for (const day of days) {
    const weekKey = weekKeyOfDateKey(day.dateKey);
    const last = weeks[weeks.length - 1];
    if (last && last.weekKey === weekKey) {
      weeks[weeks.length - 1] = {
        ...last,
        lastDateKey: day.dateKey, // days arrive ascending — the later day wins
        total: last.total + day.total,
        correct: last.correct + day.correct,
      };
    } else {
      const { week } = isoWeek(parseDateKey(day.dateKey));
      weeks.push({
        weekKey,
        week,
        firstDateKey: day.dateKey,
        lastDateKey: day.dateKey,
        total: day.total,
        correct: day.correct,
      });
    }
  }
  return weeks;
}

/** Parses "YYYY-MM-DD" back to a LOCAL Date (inverse of `localDateKey`). */
export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** True for keys that are real calendar days (DD-12: '2026-13-45' is invalid). */
function isCalendarDateKey(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return false;
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  const roundTrip = new Date(year, month - 1, day);
  return (
    roundTrip.getFullYear() === year &&
    roundTrip.getMonth() === month - 1 &&
    roundTrip.getDate() === day
  );
}

/**
 * Validates a raw (JSON-deserialized) payload into a `StatisticsData`
 * (DD-12 repair strategy): anything foreign — wrong shape, wrong `version`,
 * unknown date keys, non-numeric or impossible values (`correct > total`,
 * negatives) — is ignored or clamped. A damaged record is never displayed
 * as-is; it degrades to the empty history or a clamped subset. Days without
 * data (`total` missing/non-numeric or clamped to 0) are skipped entirely —
 * they must never appear as phantom bars (REQ-068 AC2).
 */
export function parseStatisticsData(raw: unknown): StatisticsData {
  if (typeof raw !== 'object' || raw === null) {
    return EMPTY_STATISTICS;
  }
  const candidate = raw as { version?: unknown; days?: unknown };
  if (candidate.version !== 1 || typeof candidate.days !== 'object' || candidate.days === null) {
    return EMPTY_STATISTICS;
  }
  const days = new Map<string, StatisticsDay>();
  for (const [dateKey, value] of Object.entries(candidate.days as Record<string, unknown>)) {
    if (!isCalendarDateKey(dateKey) || typeof value !== 'object' || value === null) {
      continue;
    }
    const day = value as { total?: unknown; correct?: unknown };
    if (typeof day.total !== 'number' || !Number.isFinite(day.total)) {
      continue; // a day without a usable total carries no data
    }
    const total = Math.max(0, Math.floor(day.total));
    if (total === 0) {
      continue; // zero-day = day without data (never a phantom bar)
    }
    const correct = Math.min(
      typeof day.correct === 'number' && Number.isFinite(day.correct)
        ? Math.max(0, Math.floor(day.correct))
        : 0,
      total,
    );
    days.set(dateKey, { dateKey, total, correct });
  }
  return { days };
}
