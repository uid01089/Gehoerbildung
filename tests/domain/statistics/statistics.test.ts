import { describe, expect, it } from 'vitest';
import {
  EMPTY_STATISTICS,
  aggregateWeeks,
  isoWeek,
  localDateKey,
  parseDateKey,
  parseStatisticsData,
  pruneToWindow,
  recordStatisticsEvent,
  sortDays,
  weekKeyOfDateKey,
} from '../../../src/domain/statistics/statistics';

describe('localDateKey (DD-13, AA-8 — local day boundary, not UTC)', () => {
  it('formats a local date as YYYY-MM-DD', () => {
    expect(localDateKey(new Date(2026, 10, 1, 15, 0, 0))).toBe('2026-11-01');
  });

  it('pads month and day', () => {
    expect(localDateKey(new Date(2026, 1, 3, 0, 0, 0))).toBe('2026-02-03');
  });

  it('follows LOCAL midnight — the local getters decide the day, never the UTC day', () => {
    // Constructed with local getters (month 10 = November); formatted through
    // the same local getters, so the key always matches the constructed day —
    // even when the UTC day of the instant differs (time-zone dependent).
    const lateEvening = new Date(2026, 10, 1, 0, 30, 0);
    expect(localDateKey(lateEvening)).toBe('2026-11-01');
  });
});

describe('recordStatisticsEvent (REQ-050/051 projection, F6)', () => {
  it('creates the day on the first round', () => {
    const next = recordStatisticsEvent(EMPTY_STATISTICS, '2026-11-01', 'roundStarted');
    expect([...next.days.values()]).toEqual([{ dateKey: '2026-11-01', total: 1, correct: 0 }]);
  });

  it('counts a first-attempt hit as correct (A-10) — one round per started round', () => {
    // The machine emits roundCorrect BEFORE the next roundStarted (invariant
    // §5): together they represent exactly one completed + one started round.
    let data = recordStatisticsEvent(EMPTY_STATISTICS, '2026-11-01', 'roundStarted');
    data = recordStatisticsEvent(data, '2026-11-01', 'roundCorrect');
    data = recordStatisticsEvent(data, '2026-11-01', 'roundStarted');
    expect(data.days.get('2026-11-01')).toEqual({ dateKey: '2026-11-01', total: 2, correct: 1 });
  });

  it('never mutates the previous value (immutability, like advanceCounters)', () => {
    const before = recordStatisticsEvent(EMPTY_STATISTICS, '2026-11-01', 'roundStarted');
    const after = recordStatisticsEvent(before, '2026-11-01', 'roundCorrect');
    expect(before.days.get('2026-11-01')?.total).toBe(1);
    expect(before.days.get('2026-11-01')?.correct).toBe(0);
    expect(after.days.get('2026-11-01')?.total).toBe(1);
    expect(after.days.get('2026-11-01')?.correct).toBe(1);
  });

  it('keeps other days untouched', () => {
    let data = recordStatisticsEvent(EMPTY_STATISTICS, '2026-11-01', 'roundStarted');
    data = recordStatisticsEvent(data, '2026-11-02', 'roundStarted');
    expect(data.days.get('2026-11-01')).toEqual({ dateKey: '2026-11-01', total: 1, correct: 0 });
    expect(data.days.get('2026-11-02')).toEqual({ dateKey: '2026-11-02', total: 1, correct: 0 });
  });

  it('throws when correct would exceed total (programming error guard, like advanceCounters)', () => {
    expect(() => recordStatisticsEvent(EMPTY_STATISTICS, '2026-11-01', 'roundCorrect')).toThrow(
      /exceeds total/,
    );
  });
});

describe('sortDays (ascending)', () => {
  it('sorts ascending by dateKey', () => {
    let data = EMPTY_STATISTICS;
    for (const key of ['2026-11-03', '2026-10-31', '2026-11-01']) {
      data = recordStatisticsEvent(data, key, 'roundStarted');
    }
    expect(sortDays(data).map((day) => day.dateKey)).toEqual([
      '2026-10-31',
      '2026-11-01',
      '2026-11-03',
    ]);
  });

  it('returns the empty array for the empty history', () => {
    expect(sortDays(EMPTY_STATISTICS)).toEqual([]);
  });
});

describe('pruneToWindow (G3, Nutzerentscheid 2026-11-01: letzte 30 Tage)', () => {
  it('keeps today and the 29 days before it, drops everything older', () => {
    const today = '2026-11-01'; // window: 2026-10-03 … 2026-11-01
    let data = EMPTY_STATISTICS;
    for (const key of ['2026-09-20', '2026-10-02', '2026-10-03', '2026-10-15', '2026-11-01']) {
      data = recordStatisticsEvent(data, key, 'roundStarted');
    }
    const pruned = pruneToWindow(data, today);
    expect([...pruned.days.keys()]).toEqual(['2026-10-03', '2026-10-15', '2026-11-01']);
  });

  it('never mutates the input', () => {
    const data = recordStatisticsEvent(EMPTY_STATISTICS, '2026-09-01', 'roundStarted');
    const pruned = pruneToWindow(data, '2026-11-01');
    expect(data.days.size).toBe(1);
    expect(pruned.days.size).toBe(0);
  });

  it('treats a full window of exactly 30 days as kept (inclusive cutoff)', () => {
    const today = '2026-11-01';
    const edge = '2026-10-03'; // today − 29 days
    let data = recordStatisticsEvent(EMPTY_STATISTICS, edge, 'roundStarted');
    expect(pruneToWindow(data, today).days.has(edge)).toBe(true);
    data = recordStatisticsEvent(EMPTY_STATISTICS, '2026-10-02', 'roundStarted');
    expect(pruneToWindow(data, today).days.has('2026-10-02')).toBe(false);
  });

  it('leaves the data unchanged for a foreign today key (defensive guard)', () => {
    const data = recordStatisticsEvent(EMPTY_STATISTICS, '2026-09-01', 'roundStarted');
    expect(pruneToWindow(data, 'garbage')).toBe(data);
  });
});

describe('isoWeek / weekKeyOfDateKey (Nutzerwunsch 2026-11-01: Wochenansicht)', () => {
  it('maps a mid-week date to its ISO week', () => {
    // 2026-11-01 is a Sunday → KW 44 (ISO week-year 2026).
    expect(isoWeek(new Date(2026, 10, 1))).toEqual({ year: 2026, week: 44 });
    expect(weekKeyOfDateKey('2026-11-01')).toBe('2026-W44');
  });

  it('starts weeks on Monday (Monday and Sunday share the week)', () => {
    // 2026-10-26 is a Monday, 2026-11-01 the Sunday of the same ISO week.
    expect(weekKeyOfDateKey('2026-10-26')).toBe(weekKeyOfDateKey('2026-11-01'));
  });

  it('handles year edges: days before week 1 belong to the previous week-year', () => {
    // 2027-01-01 is a Friday → still KW 53 of week-year 2026.
    expect(isoWeek(new Date(2027, 0, 1))).toEqual({ year: 2026, week: 53 });
    // 2026-01-01 is a Thursday → KW 1 of 2026.
    expect(isoWeek(new Date(2026, 0, 1))).toEqual({ year: 2026, week: 1 });
  });

  it('parses date keys back to local dates (inverse of localDateKey)', () => {
    expect(localDateKey(parseDateKey('2026-11-01'))).toBe('2026-11-01');
  });
});

describe('aggregateWeeks (F2: two bars per week, weeks without data stay hidden)', () => {
  it('sums the days of one ISO week into a single group', () => {
    const days = [
      { dateKey: '2026-10-28', total: 3, correct: 2 }, // Wednesday, KW 44
      { dateKey: '2026-11-01', total: 2, correct: 1 }, // Sunday, KW 44
    ];
    const weeks = aggregateWeeks(days);
    expect(weeks).toHaveLength(1);
    expect(weeks[0]).toEqual({
      weekKey: '2026-W44',
      week: 44,
      firstDateKey: '2026-10-28',
      lastDateKey: '2026-11-01',
      total: 5,
      correct: 3,
    });
  });

  it('creates one group per week in ascending order', () => {
    const days = [
      { dateKey: '2026-10-20', total: 1, correct: 0 }, // KW 43 (Tuesday)
      { dateKey: '2026-10-26', total: 2, correct: 1 }, // KW 44 (Monday)
      { dateKey: '2026-10-27', total: 1, correct: 1 }, // KW 44 (Tuesday)
      { dateKey: '2026-11-02', total: 4, correct: 2 }, // KW 45 (Monday)
    ];
    const weeks = aggregateWeeks(days);
    expect(weeks.map((week) => week.weekKey)).toEqual(['2026-W43', '2026-W44', '2026-W45']);
    expect(weeks[1].total).toBe(3);
    expect(weeks[1].correct).toBe(2);
  });

  it('keeps an edge day in its ISO week-year group (KW 53 of 2026)', () => {
    const weeks = aggregateWeeks([{ dateKey: '2027-01-01', total: 2, correct: 1 }]);
    expect(weeks[0].weekKey).toBe('2026-W53');
  });

  it('returns no groups for the empty history', () => {
    expect(aggregateWeeks([])).toEqual([]);
  });
});

describe('parseStatisticsData (DD-12 — repair instead of migration)', () => {
  it('accepts a valid v1 record', () => {
    const parsed = parseStatisticsData({
      version: 1,
      days: { '2026-11-01': { total: 5, correct: 3 } },
    });
    expect(parsed.days.get('2026-11-01')).toEqual({ dateKey: '2026-11-01', total: 5, correct: 3 });
  });

  it('treats non-objects as empty', () => {
    expect(parseStatisticsData(null).days.size).toBe(0);
    expect(parseStatisticsData('broken').days.size).toBe(0);
    expect(parseStatisticsData(42).days.size).toBe(0);
  });

  it('treats a foreign version as empty (no silent merging, DD-12)', () => {
    expect(parseStatisticsData({ version: 2, days: {} }).days.size).toBe(0);
    expect(parseStatisticsData({ days: {} }).days.size).toBe(0);
  });

  it('ignores entries with malformed keys or values and skips data-less days', () => {
    const parsed = parseStatisticsData({
      version: 1,
      days: {
        '2026-11-01': { total: 5, correct: 3 },
        'not-a-date': { total: 1, correct: 1 },
        '2026-11-02': 'garbage',
        '2026-11-03': { total: 'x', correct: 1 },
        '2026-11-04': { total: 0, correct: 0 }, // day without data: never a phantom bar
        '2026-13-45': { total: 5, correct: 2 }, // format-valid, NOT a calendar date
        '2026-02-30': { total: 5, correct: 2 }, // impossible day of month
      },
    });
    expect([...parsed.days.keys()]).toEqual(['2026-11-01']);
  });

  it('clamps negatives and impossible values (correct ≤ total)', () => {
    const parsed = parseStatisticsData({
      version: 1,
      days: {
        '2026-11-01': { total: -5, correct: 3 }, // clamps to a data-less day → skipped
        '2026-11-02': { total: 2, correct: 9 },
        '2026-11-03': { total: 4, correct: -2 },
      },
    });
    expect(parsed.days.has('2026-11-01')).toBe(false);
    expect(parsed.days.get('2026-11-02')).toEqual({ dateKey: '2026-11-02', total: 2, correct: 2 });
    expect(parsed.days.get('2026-11-03')).toEqual({ dateKey: '2026-11-03', total: 4, correct: 0 });
  });
});
