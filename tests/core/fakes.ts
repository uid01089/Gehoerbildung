import type {
  AppView,
  AudioEngine,
  MessageKey,
  RangePreparation,
  SessionState,
} from '../../src/core/types';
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

  private readonly noteErrorHandlers: Array<(note: Note) => void> = [];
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

  /** Simulates a load/decode failure as the real engine would report it. */
  emitNoteError(note: Note): void {
    for (const handler of this.noteErrorHandlers) {
      handler(note);
    }
  }
}

/** Recording fake for the AppView contract; the core stays DOM-free in tests. */
export class FakeAppView implements AppView {
  readonly headerSessions: SessionState[] = [];
  readonly keyboardSessions: SessionState[] = [];
  readonly messages: Array<{ key: MessageKey; note?: Note }> = [];

  renderHeader(session: SessionState): void {
    this.headerSessions.push(session);
  }

  renderKeyboard(session: SessionState): void {
    this.keyboardSessions.push(session);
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

  lastMessage(): { key: MessageKey; note?: Note } {
    return this.messages[this.messages.length - 1];
  }
}

/** Flushes pending microtasks so resolved preparation promises settle. */
export async function flushAsync(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}
