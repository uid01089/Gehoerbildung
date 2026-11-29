import type { AudioEngine, RangePreparation } from '../core/types';
import type { Note } from '../domain/music/note';
import type { PitchRange } from '../domain/music/pitch-range';

export interface FakeAudioEngineOptions {
  /** Called for every playNotes order — used by the e2e test adapter. */
  readonly onOrderPlayed?: (notes: readonly Note[]) => void;
}

/**
 * Silent fake AudioEngine for DEV test runs (design.md §12.2): preparations
 * resolve immediately without failures, playback is only recorded. Never used
 * in production bundles (guarded by `import.meta.env.DEV` in the test adapter).
 */
export class FakeAudioEngine implements AudioEngine {
  unlockCalls = 0;
  stopPlaybackCalls = 0;
  readonly playedOrders: Note[][] = [];
  readonly soundSourceIds: Array<string | null> = [];

  private readonly noteErrorHandlers: Array<(note: Note) => void> = [];
  private readonly soundSourceErrorHandlers: Array<() => void> = [];
  private readonly onOrderPlayed: ((notes: readonly Note[]) => void) | null;

  constructor(options: FakeAudioEngineOptions = {}) {
    this.onOrderPlayed = options.onOrderPlayed ?? null;
  }

  prepareRange(range: PitchRange): Promise<RangePreparation> {
    return Promise.resolve({ range, failedNotes: [] });
  }

  playNotes(notes: readonly Note[]): void {
    this.playedOrders.push([...notes]);
    this.onOrderPlayed?.([...notes]);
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
