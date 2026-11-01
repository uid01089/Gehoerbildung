import { parseStatisticsData, type StatisticsData } from '../domain/statistics/statistics';
import type { StatisticsLoadResult, StatisticsSaveResult, StatisticsStore } from '../core/types';

/**
 * Storage schema (DD-12): one JSON record under a version-carrying key.
 * Schema v1 holds cumulative per-day values; a future v2 would read v1 once
 * and write v2 explicitly — both formats are never mixed.
 */
const STORAGE_KEY = 'gehoerbildung.statistik.v1';

/** Non-throwing in-memory implementation; the app core's default store (DD-15). */
export class InMemoryStatisticsStore implements StatisticsStore {
  private data: StatisticsData = { days: new Map() };

  load(): StatisticsLoadResult {
    return { kind: 'ok', data: this.data };
  }

  save(data: StatisticsData): StatisticsSaveResult {
    this.data = data;
    return { kind: 'ok' };
  }

  clear(): StatisticsSaveResult {
    this.data = { days: new Map() };
    return { kind: 'ok' };
  }
}

/**
 * `StatisticsStore` implementation over localStorage (REQ-069, F5, E10) — the
 * ONLY place in the app that knows localStorage. Every access sits in a
 * try/catch (quota, private mode, disabled storage): failures are reported as
 * results, never thrown (DD-15). A missing/damaged/foreign-version record is
 * treated as EMPTY and is fully overwritten by the next save (DD-12).
 */
export class LocalStatisticsStore implements StatisticsStore {
  private readonly storage: Storage;

  /**
   * @param storage injected by the composition root (whose own access to
   *   `window.localStorage` is guarded — a blocked getter degrades the whole
   *   session to the in-memory store, DD-15 boot guard)
   */
  constructor(storage: Storage) {
    this.storage = storage;
  }

  load(): StatisticsLoadResult {
    let raw: string | null;
    try {
      raw = this.storage.getItem(STORAGE_KEY); // storage ACCESS failure ⇒ error (DD-15)
    } catch {
      return { kind: 'error' };
    }
    if (raw === null) {
      return { kind: 'ok', data: { days: new Map() } };
    }
    try {
      // Damaged JSON is NOT a storage failure: repair strategy (DD-12, §11
      // case 16) — parse/validate degrade to an empty/clamped history with an
      // `ok` result; the next save fully overwrites. Only genuine storage
      // access errors report `error` (DD-15 message).
      return { kind: 'ok', data: parseStatisticsData(JSON.parse(raw)) };
    } catch {
      return { kind: 'ok', data: { days: new Map() } };
    }
  }

  save(data: StatisticsData): StatisticsSaveResult {
    try {
      const days: Record<string, { total: number; correct: number }> = {};
      for (const [dateKey, day] of data.days) {
        days[dateKey] = { total: day.total, correct: day.correct };
      }
      this.storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, days }));
      return { kind: 'ok' };
    } catch {
      return { kind: 'error' };
    }
  }

  clear(): StatisticsSaveResult {
    try {
      this.storage.removeItem(STORAGE_KEY);
      return { kind: 'ok' };
    } catch {
      return { kind: 'error' };
    }
  }
}
