import type {
  AppView,
  AudioEngine,
  Clock,
  MessageKey,
  RangePreparation,
  SessionState,
  StatisticsLoadResult,
  StatisticsSaveResult,
  StatisticsStore,
} from '../../src/core/types';
import type { StatisticsData } from '../../src/domain/statistics/statistics';
import type { Note } from '../../src/domain/music/note';
import type { PitchRange } from '../../src/domain/music/pitch-range';

/**
 * Recording fake for the AudioEngine contract (design.md §12.1). Preparations
 * resolve only when the test calls {@link resolveNextPreparation}, which makes
 * async core flows fully deterministic.
 */
export class FakeAudioEngine implements AudioEngine {
  unlockCalls = 0;
  stopPlaybackCalls = 0;
  readonly requestedRanges: PitchRange[] = [];
  readonly playedOrders: Note[][] = [];
  readonly soundSourceIds: Array<string | null> = [];

  private readonly noteErrorHandlers: Array<(note: Note) => void> = [];
  private readonly soundSourceErrorHandlers: Array<() => void> = [];
  private readonly pendingPreparations: Array<{
    range: PitchRange;
    resolve: (preparation: RangePreparation) => void;
  }> = [];

  prepareRange(range: PitchRange): Promise<RangePreparation> {
    this.requestedRanges.push(range);
    return new Promise((resolve) => {
      this.pendingPreparations.push({ range, resolve });
    });
  }

  hasPendingPreparation(): boolean {
    return this.pendingPreparations.length > 0;
  }

  /** Resolves the oldest pending preparation with the given failures. */
  resolveNextPreparation(failedNotes: readonly Note[] = []): void {
    const next = this.pendingPreparations.shift();
    if (!next) {
      throw new Error('No pending preparation to resolve');
    }
    next.resolve({ range: next.range, failedNotes: [...failedNotes] });
  }

  playNotes(notes: readonly Note[]): void {
    this.playedOrders.push([...notes]);
  }

  stopPlayback(): void {
    this.stopPlaybackCalls += 1;
  }

  unlock(): void {
    this.unlockCalls += 1;
  }

  onNoteError(handler: (note: Note) => void): void {
    this.noteErrorHandlers.push(handler);
  }

  setSoundSource(sourceId: string | null): void {
    this.soundSourceIds.push(sourceId);
  }

  onSoundSourceError(handler: () => void): void {
    this.soundSourceErrorHandlers.push(handler);
  }

  /** Simulates a load/decode failure as the real engine would report it. */
  emitNoteError(note: Note): void {
    for (const handler of this.noteErrorHandlers) {
      handler(note);
    }
  }

  /** Simulates a sound-source failure as the real engine would report it once. */
  emitSoundSourceError(): void {
    for (const handler of this.soundSourceErrorHandlers) {
      handler();
    }
  }
}

/** Recording fake for the AppView contract; the core stays DOM-free in tests. */
export class FakeAppView implements AppView {
  readonly headerSessions: SessionState[] = [];
  readonly keyboardSessions: SessionState[] = [];
  readonly statisticsSessions: SessionState[] = [];
  readonly messages: Array<{ key: MessageKey; note?: Note }> = [];

  renderHeader(session: SessionState): void {
    this.headerSessions.push(session);
  }

  renderKeyboard(session: SessionState): void {
    this.keyboardSessions.push(session);
  }

  renderStatistics(session: SessionState): void {
    this.statisticsSessions.push(session);
  }

  showMessage(key: MessageKey, note?: Note): void {
    this.messages.push({ key, note });
  }

  lastHeader(): SessionState {
    return this.headerSessions[this.headerSessions.length - 1];
  }

  lastKeyboard(): SessionState {
    return this.keyboardSessions[this.keyboardSessions.length - 1];
  }

  lastStatistics(): SessionState {
    return this.statisticsSessions[this.statisticsSessions.length - 1];
  }

  lastMessage(): { key: MessageKey; note?: Note } {
    return this.messages[this.messages.length - 1];
  }
}

/**
 * In-memory statistics store fake (design.md §12.1): records load/save/clear
 * and can be switched into a failure mode to exercise the DD-15 path. Mirrors
 * the real store's full-overwrite save semantics.
 */
export class FakeStatisticsStore implements StatisticsStore {
  readonly saveCalls: StatisticsData[] = [];
  clearCalls = 0;
  failNextSave = false;
  failLoads = false;
  failClear = false;

  private data: StatisticsData = { days: new Map() };

  load(): StatisticsLoadResult {
    if (this.failLoads) {
      return { kind: 'error' };
    }
    return { kind: 'ok', data: this.data };
  }

  save(data: StatisticsData): StatisticsSaveResult {
    this.saveCalls.push(data);
    if (this.failNextSave) {
      this.failNextSave = false;
      return { kind: 'error' };
    }
    this.data = data;
    return { kind: 'ok' };
  }

  clear(): StatisticsSaveResult {
    this.clearCalls += 1;
    if (this.failClear) {
      return { kind: 'error' };
    }
    this.data = { days: new Map() };
    return { kind: 'ok' };
  }
}

/** Injectable clock fake (AA-8/DD-13): callable `Clock` with a settable instant. */
export interface FakeClock extends Clock {
  /** @param now every later clock invocation returns this instant */
  set(now: Date): void;
}

/** @param now initial instant; defaults to a fixed deterministic timestamp */
export function createFakeClock(
  now: Date = new Date(2026, 10, 1, 15, 0, 0), // 2026-11-01 15:00 local
): FakeClock {
  const current = { now };
  const clock = (() => current.now) as FakeClock;
  clock.set = (next: Date) => {
    current.now = next;
  };
  return clock;
}

/** Flushes pending microtasks so resolved preparation promises settle. */
export async function flushAsync(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}
