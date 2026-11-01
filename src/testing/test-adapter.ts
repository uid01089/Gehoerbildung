import type { NoteCatalog } from '../core/types';
import type { Random } from '../domain/game/game-machine';
import { formatNote, type Note } from '../domain/music/note';
import { enumerateRange, type PitchRange } from '../domain/music/pitch-range';
import { FakeAudioEngine } from './fake-audio-engine';

export interface TestAdapter {
  readonly catalog: NoteCatalog;
  readonly engine: FakeAudioEngine;
  readonly random: Random;
}

export interface EarTrainingTestAdapter {
  readonly playedOrders: string[][];
  /** Live count of stopPlayback calls on the fake engine (REQ-064/065 e2e). */
  readonly stopCount: number;
}

declare global {
  interface Window {
    __earTrainingTestAdapter?: EarTrainingTestAdapter;
  }
}

/** Deterministic PRNG (mulberry32) so e2e runs get a reproducible target sequence. */
export function createSeededRandom(seed: number): Random {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Test-mode wiring per design.md §12.2: active ONLY in DEV builds (`vite dev`)
 * when the URL carries `?test=1`. Swaps in a silent fake audio engine and a
 * fake catalog (F3..F5) so e2e runs work without real MP3 assets, and exposes
 * the played orders (canonical note strings) plus the stopPlayback counter on
 * `window.__earTrainingTestAdapter` for target assertions. Production builds
 * keep the real engine — `import.meta.env.DEV` is statically false there.
 */
export function setupTestMode(): TestAdapter | null {
  if (!import.meta.env.DEV) {
    return null;
  }
  const urlParameters = new URLSearchParams(window.location.search);
  if (!urlParameters.has('test')) {
    return null;
  }
  const testRange: PitchRange = {
    lowestNote: { name: 'F', octave: 3 },
    highestNote: { name: 'F', octave: 5 },
  };
  const notes: readonly Note[] = enumerateRange(testRange);
  const catalog: NoteCatalog = {
    availableNotes: () => notes,
    filePath: (note) => `${import.meta.env.BASE_URL}assets/${formatNote(note)}.mp3`,
  };
  const playedOrders: string[][] = [];
  const engine = new FakeAudioEngine({
    onOrderPlayed: (order) => {
      playedOrders.push(order.map(formatNote));
    },
  });
  window.__earTrainingTestAdapter = {
    playedOrders,
    get stopCount() {
      return engine.stopPlaybackCalls;
    },
  };
  return { catalog, engine, random: createSeededRandom(20261031) };
}
