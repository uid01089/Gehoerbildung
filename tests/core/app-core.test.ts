import { describe, expect, it } from 'vitest';
import { AppCore, type AppCoreDependencies } from '../../src/core/app-core';
import type { NoteCatalog } from '../../src/core/types';
import { formatNote, type Note, type NoteName } from '../../src/domain/music/note';
import { DEFAULT_RANGE, enumerateRange, type PitchRange } from '../../src/domain/music/pitch-range';
import { EMPTY_STATISTICS, recordStatisticsEvent } from '../../src/domain/statistics/statistics';
import {
  FakeAppView,
  FakeAudioEngine,
  createFakeClock,
  FakeStatisticsStore,
  flushAsync,
} from './fakes';

const n = (name: NoteName, octave: number): Note => ({ name, octave });

/** Catalog spans F3..F5 so range changes stay inside available tones. */
const CATALOG_NOTES = enumerateRange({
  lowestNote: n('F', 3),
  highestNote: n('F', 5),
});

const f3 = n('F', 3);
const fis3 = n('Fis', 3);
const g3 = n('G', 3);
const a3 = n('A', 3);
const c4c5: PitchRange = { lowestNote: n('C', 4), highestNote: n('C', 5) };
const g3g4: PitchRange = { lowestNote: n('G', 3), highestNote: n('G', 4) };

interface Harness {
  core: AppCore;
  engine: FakeAudioEngine;
  view: FakeAppView;
}

function createHarness(): Harness {
  const engine = new FakeAudioEngine();
  const view = new FakeAppView();
  const catalog: NoteCatalog = {
    availableNotes: () => CATALOG_NOTES,
    filePath: (note) => `/assets/${formatNote(note)}.mp3`,
  };
  const dependencies: AppCoreDependencies = { catalog, engine, view, random: () => 0 };
  return { core: new AppCore(dependencies), engine, view };
}

/** Starts the session and completes the initial default-range preparation. */
async function startReadySession(harness: Harness): Promise<void> {
  harness.core.startSession();
  harness.engine.resolveNextPreparation();
  await flushAsync();
}

describe('S5 — startSession', () => {
  it('prepares the default range without unlocking audio and renders the session', async () => {
    const h = createHarness();
    h.core.startSession();
    expect(h.engine.unlockCalls).toBe(0); // session start is not a user gesture
    expect(h.engine.requestedRanges).toEqual([DEFAULT_RANGE]);
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13);
    expect(h.view.lastHeader().counters).toEqual({ total: 0, correct: 0 });
    expect(h.view.lastHeader().game.phase).toBe('idle');
    expect(h.view.lastHeader().labelsVisible).toBe(true);
  });
});

describe('S2 — game start (REQ-047)', () => {
  it('unlocks audio, plays the target and counts the first round', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    expect(h.engine.unlockCalls).toBe(1);
    expect(h.engine.playedOrders).toEqual([[f3]]);
    const header = h.view.lastHeader();
    expect(header.game.phase).toBe('firstAttempt');
    expect(header.counters).toEqual({ total: 1, correct: 0 });
  });

  it('blocks the start when fewer than two notes are playable (§11 case 3)', async () => {
    const h = createHarness();
    h.core.startSession();
    h.engine.resolveNextPreparation(CATALOG_NOTES.filter((note) => formatNote(note) !== 'F3'));
    await flushAsync();
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)).toEqual(['F3']);
    h.core.onGameStart();
    expect(h.view.lastMessage().key).toBe('tooFewPlayableNotes');
    expect(h.engine.playedOrders).toHaveLength(0);
  });

  it('holds a start pressed during preparation and fires it once ready (§11 case 7)', async () => {
    const h = createHarness();
    h.core.startSession(); // preparation pending
    h.core.onGameStart();
    expect(h.engine.playedOrders).toHaveLength(0);
    expect(h.view.lastHeader().startPending).toBe(true);
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.engine.playedOrders).toEqual([[f3]]);
    expect(h.view.lastHeader().startPending).toBe(false);
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
  });
});

describe('S1/S3 — key presses (DD-3, AA-2)', () => {
  it('plays a free-play note through the machine without touching counters', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onKeyPress(g3);
    expect(h.engine.unlockCalls).toBe(1);
    expect(h.engine.playedOrders).toEqual([[g3]]);
    expect(h.view.lastHeader().counters).toEqual({ total: 0, correct: 0 });
  });

  it('rejects a note outside the playable set without playing it (REQ-020 AC2)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onKeyPress(n('C', 5)); // in catalog, outside the F3–F4 range
    expect(h.view.lastMessage()).toEqual({ key: 'noteUnavailable', note: n('C', 5) });
    expect(h.engine.playedOrders).toHaveLength(0);
  });

  it('starts the next round with a single [attempt] order on a first-attempt hit', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(f3);
    // Press: the pressed tone alone sounds (REQ-042, Nutzerentscheid 2026-10-31).
    expect(h.engine.playedOrders[1]).toEqual([f3]);
    // Release: the NEW target of the follow-up round replays (REQ-042 AC2).
    h.core.onKeyRelease();
    expect(h.engine.playedOrders[2]).toEqual([fis3]);
    const header = h.view.lastHeader();
    expect(header.counters).toEqual({ total: 2, correct: 1 });
    expect(header.game.phase === 'firstAttempt' && formatNote(header.game.targetNote)).toBe('Fis3');
  });

  it('enters retry without counter changes on a wrong first attempt', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(fis3);
    expect(h.engine.playedOrders[1]).toEqual([fis3]);
    const header = h.view.lastHeader();
    expect(header.counters).toEqual({ total: 1, correct: 0 });
    expect(header.game.phase).toBe('retry');
  });

  it('keeps "correct" bound to the first attempt through a full retry chain (A-10)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(fis3); // wrong — pressed tone alone
    h.core.onKeyPress(g3); // wrong — pressed tone alone
    h.core.onKeyPress(f3); // correct retry — must NOT count as richtig erkannt
    expect(h.engine.playedOrders).toEqual([[f3], [fis3], [g3], [f3]]);
    expect(h.view.lastHeader().counters).toEqual({ total: 2, correct: 0 });
    expect(h.view.lastHeader().game.phase).toBe('firstAttempt');
  });

  it('treats a press during a running playback as a new attempt (AA-2)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(fis3);
    h.core.onKeyPress(g3); // interrupts the running playback at core level
    expect(h.engine.playedOrders).toEqual([[f3], [fis3], [g3]]);
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
  });
});

describe('key release (REQ-042, Nutzerentscheid 2026-10-31)', () => {
  it('replays the target while a round is open without changing state or counters', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyRelease();
    expect(h.engine.playedOrders).toEqual([[f3], [f3]]);
    const header = h.view.lastHeader();
    expect(header.game.phase).toBe('firstAttempt');
    expect(header.counters).toEqual({ total: 1, correct: 0 });
  });

  it('stops the sounding free-play tone on release without a new order (REQ-065 AC2, D10)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onKeyPress(g3); // press → playNotes([g3]) with Ablöse
    h.core.onKeyRelease(); // release of the last contact in idle → stopPlayback effect
    // Press + immediate release: no additional order — the stop supersedes it (D8).
    expect(h.engine.playedOrders).toEqual([[g3]]);
    expect(h.engine.stopPlaybackCalls).toBe(1);
    expect(h.view.lastHeader().game.phase).toBe('idle');
    expect(h.view.lastHeader().counters).toEqual({ total: 0, correct: 0 });
  });

  it('a wrong press then its release records [[attempt], [target]]', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(fis3); // wrong: pressed tone alone
    h.core.onKeyRelease(); // target replays
    expect(h.engine.playedOrders).toEqual([[f3], [fis3], [f3]]);
    expect(h.view.lastHeader().game.phase).toBe('retry');
  });

  it('an unavailable-key press registers nothing, but its release still replays the target', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(n('C', 5)); // in catalog, outside the F3–F4 range → message only
    expect(h.view.lastMessage().key).toBe('noteUnavailable');
    h.core.onKeyRelease(); // the core decides by round state, not by which key
    expect(h.engine.playedOrders).toEqual([[f3], [f3]]);
  });
});

describe('game abort (REQ-064, D1–D6)', () => {
  it('ends an open round: playback stops, phase idle, counters stay (D3/D5)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // counters 0/1
    h.core.onKeyPress(fis3); // wrong attempt → retry with missed feedback
    h.core.onGameAbort();
    expect(h.engine.stopPlaybackCalls).toBe(1); // running playback stops immediately (D5)
    const header = h.view.lastHeader();
    expect(header.game.phase).toBe('idle');
    expect(header.counters).toEqual({ total: 1, correct: 0 }); // abort is no counter reset (D3)
    expect(header.startPending).toBe(false);
  });

  it('clears the round feedback through the return to free play (AC6)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(fis3); // feedback 'missed'
    h.core.onGameAbort();
    // Idle state carries no feedback attribute; the projection renders none.
    expect(h.view.lastHeader().game).toEqual({ phase: 'idle' });
  });

  it('aborts a pending start: nothing starts afterwards (D4/D6, AC8)', async () => {
    const h = createHarness();
    h.core.startSession(); // preparation pending
    h.core.onGameStart(); // start clicked during preparation → startPending
    expect(h.view.lastHeader().startPending).toBe(true);
    h.core.onGameAbort();
    expect(h.engine.stopPlaybackCalls).toBe(1);
    const header = h.view.lastHeader();
    expect(header.startPending).toBe(false); // cleared BEFORE the dispatch renders (D4)
    expect(header.game.phase).toBe('idle');
    h.engine.resolveNextPreparation(); // the still-running preparation resolves late
    await flushAsync();
    expect(h.engine.playedOrders).toHaveLength(0); // no delayed game start fires
    expect(h.view.lastHeader().game.phase).toBe('idle');
  });

  it('is a defensive no-op in idle without a pending start', async () => {
    const h = createHarness();
    await startReadySession(h);
    const headerCount = h.view.headerSessions.length;
    h.core.onGameAbort();
    expect(h.engine.stopPlaybackCalls).toBe(0); // no stop
    expect(h.view.headerSessions.length).toBe(headerCount); // no dispatch, no render
    expect(h.view.lastHeader().game.phase).toBe('idle');
  });

  it('leaves the counters of a started round untouched (0/1 stays, D3)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // 0/1
    h.core.onGameAbort();
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
    expect(h.engine.playedOrders).toEqual([[f3]]); // abort adds no playback order
  });
});

describe('S4 — range selection (REQ-030/031/032, A-11)', () => {
  it('rejects a reversed range with a message and keeps everything active (REQ-031 AC1/AC3)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onRangeSelected({ lowestNote: n('F', 4), highestNote: n('F', 3) });
    expect(h.view.lastMessage().key).toBe('rangeReversed');
    expect(h.engine.requestedRanges).toHaveLength(1); // no new preparation
    expect(h.engine.stopPlaybackCalls).toBe(0);
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13);
    expect(h.view.lastHeader().game.phase).toBe('firstAttempt'); // game untouched
  });

  it('rejects a single-tone range as too short (REQ-031 AC2)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onRangeSelected({ lowestNote: f3, highestNote: f3 });
    expect(h.view.lastMessage().key).toBe('rangeTooShort');
    expect(h.engine.requestedRanges).toHaveLength(1);
  });

  it('treats an identical selection as a no-op', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onRangeSelected(DEFAULT_RANGE);
    expect(h.engine.requestedRanges).toHaveLength(1);
    expect(h.engine.stopPlaybackCalls).toBe(0);
    expect(h.view.messages).toHaveLength(0);
  });

  it('ends a running game, rebuilds immediately and auto-restarts after preparation (REQ-032 AC2)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // 0/1
    h.core.onRangeSelected(c4c5);
    expect(h.engine.stopPlaybackCalls).toBe(1);
    const interim = h.view.lastKeyboard();
    expect(interim.range).toEqual(c4c5);
    expect(interim.game.phase).toBe('idle');
    expect(interim.startPending).toBe(true);
    h.engine.resolveNextPreparation();
    await flushAsync();
    const header = h.view.lastHeader();
    expect(header.counters).toEqual({ total: 1, correct: 0 }); // reset + new round started
    expect(header.game.phase).toBe('firstAttempt');
    expect(h.engine.playedOrders.at(-1)).toEqual([n('C', 4)]);
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13);
  });

  it('stays in free play when no game was active (no auto-start)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onRangeSelected(c4c5);
    expect(h.view.lastKeyboard().startPending).toBe(false);
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.engine.playedOrders).toHaveLength(0);
    expect(h.view.lastHeader().game.phase).toBe('idle');
  });

  it('discards stale preparation results and applies only the latest (§8)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // 0/1
    h.core.onRangeSelected(c4c5); // pending preparation 2, startPending = true
    h.core.onRangeSelected(g3g4); // game idle now; pending preparation 3
    h.engine.resolveNextPreparation(); // resolves the STALE preparation 2
    await flushAsync();
    expect(h.engine.playedOrders).toHaveLength(1); // no auto-start from the stale result
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)[0]).toBe('F3'); // not recomputed
    h.engine.resolveNextPreparation(); // resolves the fresh preparation 3
    await flushAsync();
    expect(h.engine.playedOrders).toEqual([[f3], [g3]]); // auto-start from the fresh result
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)[0]).toBe('G3');
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
  });
});

describe('broken notes (REQ-020 AC2, §11 case 2)', () => {
  it('aborts the game when the target note fails and keeps truthful counters', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // target F3, counters 0/1
    h.engine.emitNoteError(f3);
    const messageKeys = h.view.messages.map((message) => message.key);
    expect(messageKeys).toContain('noteUnavailable');
    expect(h.view.lastMessage().key).toBe('gameAbortedTargetUnavailable');
    expect(h.view.lastHeader().game.phase).toBe('idle');
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)).not.toContain('F3');
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(12);
  });
});

describe('label toggle (REQ-063)', () => {
  it('flips the display state and re-renders', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onLabelsToggled();
    expect(h.view.lastKeyboard().labelsVisible).toBe(false);
    h.core.onLabelsToggled();
    expect(h.view.lastKeyboard().labelsVisible).toBe(true);
  });
});

describe('halftones toggle (REQ-066, E1–E5)', () => {
  /** The white tones of the default range F3–F4 (the five blacks are filtered out). */
  const WHITES = ['F3', 'G3', 'A3', 'H3', 'C4', 'D4', 'E4', 'F4'];

  it('starts with halftones included (AC1, E1)', async () => {
    const h = createHarness();
    await startReadySession(h);
    expect(h.view.lastHeader().halftonesIncluded).toBe(true);
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13);
  });

  it('filters the blacks out centrally in idle without starting anything (AC2/AC4, E2)', async () => {
    const h = createHarness();
    await startReadySession(h);
    const unlocksBefore = h.engine.unlockCalls;
    const headersBefore = h.view.headerSessions.length;
    const keyboardsBefore = h.view.keyboardSessions.length;
    h.core.onHalftonesToggled();
    const header = h.view.lastHeader();
    expect(header.halftonesIncluded).toBe(false);
    expect(header.playableNotes.map(formatNote)).toEqual(WHITES);
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)).toEqual(WHITES);
    expect(h.engine.playedOrders).toHaveLength(0); // nothing starts in idle
    expect(h.engine.stopPlaybackCalls).toBe(1); // S4 precedent: every config change stops
    expect(h.engine.unlockCalls).toBe(unlocksBefore + 1); // checkbox click is a user gesture
    expect(h.view.headerSessions.length).toBe(headersBefore + 1);
    expect(h.view.keyboardSessions.length).toBe(keyboardsBefore + 1);
  });

  it('re-includes the blacks on toggle-on in idle (13 playable, no start)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onHalftonesToggled();
    h.core.onHalftonesToggled();
    expect(h.view.lastHeader().halftonesIncluded).toBe(true);
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13);
    expect(h.engine.playedOrders).toHaveLength(0);
  });

  it('restarts a running game automatically with the white-only pool (AC4, E4)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // counters 0/1, target F3 (random always 0)
    h.core.onHalftonesToggled();
    expect(h.engine.stopPlaybackCalls).toBe(1); // running playback stops
    const header = h.view.lastHeader();
    expect(header.game.phase).toBe('firstAttempt'); // auto new game (A-11)
    expect(header.counters).toEqual({ total: 1, correct: 0 }); // reset via gameStarted
    expect(header.playableNotes.map(formatNote)).toEqual(WHITES);
    const lastOrder = h.engine.playedOrders.at(-1);
    expect(lastOrder).toHaveLength(1);
    expect(WHITES).toContain(formatNote(lastOrder![0])); // target drawn from whites only
  });

  it('shows the start guard when the toggle leaves fewer than two playable notes (AC5, E5)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onRangeSelected({ lowestNote: n('C', 4), highestNote: n('Cis', 4) });
    h.engine.resolveNextPreparation();
    await flushAsync();
    h.core.onGameStart(); // pool [C4, Cis4] → target C4, counters 0/1
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
    h.core.onHalftonesToggled(); // Cis4 deselected → 1 playable note remains
    expect(h.view.lastMessage().key).toBe('tooFewPlayableNotes');
    expect(h.view.lastHeader().game.phase).toBe('idle'); // round ended in free play
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 }); // no reset without gameStarted
    expect(h.engine.playedOrders).toEqual([[n('C', 4)]]); // no new orders
  });

  it('lets the running preparation completion apply the filtered pool (idle, no start)', async () => {
    const h = createHarness();
    h.core.startSession(); // preparation pending
    h.core.onHalftonesToggled(); // no second preparation (DD-11)
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.engine.requestedRanges).toHaveLength(1); // no re-preparation
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)).toEqual(WHITES);
    expect(h.view.lastHeader().startPending).toBe(false);
    expect(h.view.lastHeader().game.phase).toBe('idle');
    expect(h.engine.playedOrders).toHaveLength(0);
  });

  it('resolves a pending start with the filtered pool after the toggle (startPending)', async () => {
    const h = createHarness();
    h.core.startSession(); // preparation pending
    h.core.onGameStart(); // startPending = true
    h.core.onHalftonesToggled();
    expect(h.view.lastHeader().startPending).toBe(true); // S7 touches it neither way
    h.engine.resolveNextPreparation();
    await flushAsync();
    const header = h.view.lastHeader();
    expect(header.startPending).toBe(false);
    expect(header.game.phase).toBe('firstAttempt'); // auto-start from the completion handler
    expect(header.counters).toEqual({ total: 1, correct: 0 });
    expect(header.playableNotes.map(formatNote)).toEqual(WHITES);
    const lastOrder = h.engine.playedOrders.at(-1);
    expect(WHITES).toContain(formatNote(lastOrder![0]));
  });

  it('restarts with the full pool when re-included during a round', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onHalftonesToggled(); // whites only (idle)
    h.core.onGameStart(); // white-only round, target F3
    expect(h.view.lastHeader().counters).toEqual({ total: 1, correct: 0 });
    h.core.onHalftonesToggled(); // re-include mid-round
    const header = h.view.lastHeader();
    expect(header.halftonesIncluded).toBe(true);
    expect(header.game.phase).toBe('firstAttempt');
    expect(header.counters).toEqual({ total: 1, correct: 0 });
    expect(header.playableNotes).toHaveLength(13); // blacks may become targets again
    const lastOrder = h.engine.playedOrders.at(-1);
    expect(enumerateRange(DEFAULT_RANGE).map(formatNote)).toContain(formatNote(lastOrder![0]));
  });
});

describe('reference tone (REQ-071, H1–H3)', () => {
  const cis4 = n('Cis', 4);

  it('starts with no reference tone (AC1, H2)', async () => {
    const h = createHarness();
    await startReadySession(h);
    expect(h.view.lastHeader().referenceNote).toBeNull();
  });

  it('plays [reference, target] on game start and on the release replay (AC2, H1)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(g3);
    expect(h.view.lastHeader().referenceNote).toEqual(g3);
    h.core.onGameStart();
    expect(h.engine.playedOrders[0]).toEqual([g3, f3]); // reference precedes the target
    h.core.onKeyRelease();
    expect(h.engine.playedOrders[1]).toEqual([g3, f3]); // replay keeps the reference
  });

  it('never precedes a pressed tone: attempts and free play stay single-note (H1)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(g3);
    h.core.onKeyPress(a3);
    expect(h.engine.playedOrders[0]).toEqual([a3]); // free play: pressed tone alone
    h.core.onGameStart();
    h.core.onKeyPress(fis3); // wrong attempt
    expect(h.engine.playedOrders.at(-1)).toEqual([fis3]); // pressed tone alone (REQ-042)
    expect(h.engine.playedOrders.at(-2)).toEqual([g3, f3]); // the target order had it
  });

  it('changes no counters, no game state, no playback (AC4, session invariance)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // 0/1, target F3
    const headerBefore = h.view.lastHeader();
    const stopsBefore = h.engine.stopPlaybackCalls;
    const keyboardsBefore = h.view.keyboardSessions.length;
    h.core.onReferenceSelected(g3);
    const header = h.view.lastHeader();
    expect(header.referenceNote).toEqual(g3);
    expect(header.counters).toEqual(headerBefore.counters);
    expect(header.game).toEqual(headerBefore.game);
    expect(h.engine.stopPlaybackCalls).toBe(stopsBefore);
    expect(h.engine.playedOrders).toHaveLength(1); // no new order
    expect(h.view.keyboardSessions.length).toBe(keyboardsBefore); // no keyboard rebuild
  });

  it('treats an identical selection as a no-op and rejects unplayable notes (AC3)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(g3);
    const headersAfterSelect = h.view.headerSessions.length;
    h.core.onReferenceSelected(g3);
    expect(h.view.headerSessions.length).toBe(headersAfterSelect); // no change, no render
    h.core.onReferenceSelected(n('C', 5)); // in catalog, outside the F3–F4 range
    expect(h.view.lastHeader().referenceNote).toEqual(g3); // rejected, setting unchanged
  });

  it('prunes the reference when a range change leaves it outside the new range (AC5, H3)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(g3);
    h.core.onRangeSelected(c4c5); // C4–C5 does not contain G3
    expect(h.view.lastHeader().referenceNote).toBeNull();
    h.engine.resolveNextPreparation();
    await flushAsync();
    h.core.onGameStart();
    expect(h.engine.playedOrders[0]).toHaveLength(1); // pruned → single-note target order
  });

  it('keeps the reference when it stays inside the new range (AC5)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(g3);
    h.core.onRangeSelected(g3g4); // G3–G4 contains G3
    expect(h.view.lastHeader().referenceNote).toEqual(g3);
    h.engine.resolveNextPreparation();
    await flushAsync();
    h.core.onGameStart();
    expect(h.engine.playedOrders[0][0]).toEqual(g3); // still precedes the target
  });

  it('prunes a black-key reference when the halftones toggle deselects it (AC5)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(cis4);
    h.core.onHalftonesToggled(); // blacks deselected → Cis4 leaves the pool
    expect(h.view.lastHeader().referenceNote).toBeNull();
    expect(h.view.lastHeader().playableNotes).not.toContainEqual(cis4);
  });

  it('falls back to none when the reference note fails to load (AC5)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(f3);
    h.engine.emitNoteError(f3);
    expect(h.view.lastHeader().referenceNote).toBeNull();
    expect(h.view.messages.some((message) => message.key === 'noteUnavailable')).toBe(true);
  });

  it('prunes the reference when the preparation reports it as failed (AC5)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onReferenceSelected(f3);
    h.core.onRangeSelected({ lowestNote: n('E', 3), highestNote: n('G', 4) }); // contains F3
    h.engine.resolveNextPreparation([f3]); // preparation reports F3 as broken
    await flushAsync();
    expect(h.view.lastHeader().referenceNote).toBeNull();
    expect(h.view.lastKeyboard().playableNotes.map(formatNote)).not.toContain('F3');
  });
});

interface StatisticsHarness {
  core: AppCore;
  engine: FakeAudioEngine;
  view: FakeAppView;
  store: FakeStatisticsStore;
  clock: ReturnType<typeof createFakeClock>;
}

function createStatisticsHarness(): StatisticsHarness {
  const engine = new FakeAudioEngine();
  const view = new FakeAppView();
  const store = new FakeStatisticsStore();
  const clock = createFakeClock(); // fixed instant: 2026-11-01 15:00 local
  const catalog: NoteCatalog = {
    availableNotes: () => CATALOG_NOTES,
    filePath: (note) => `/assets/${formatNote(note)}.mp3`,
  };
  const dependencies: AppCoreDependencies = {
    catalog,
    engine,
    view,
    random: () => 0,
    statisticsStore: store,
    clock,
  };
  return { core: new AppCore(dependencies), engine, view, store, clock };
}

describe('S8 — statistics writes (REQ-069 AC1, F6)', () => {
  it('persists after each counter change: first-attempt hit → correct, retry hit → total only', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onGameStart(); // roundStarted → total 1 (target F3)
    expect(h.store.saveCalls).toHaveLength(1);
    expect([...h.store.saveCalls[0].days.values()]).toEqual([
      { dateKey: '2026-11-01', total: 1, correct: 0 },
    ]);
    h.core.onKeyPress(g3); // wrong attempt: pressed tone only, NO counter event
    expect(h.store.saveCalls).toHaveLength(1); // no write for misses (A-5)
    h.core.onKeyPress(f3); // RETRY hit: no roundCorrect (A-10) — total only
    expect(h.store.saveCalls).toHaveLength(2);
    expect([...h.store.saveCalls[1].days.values()]).toEqual([
      { dateKey: '2026-11-01', total: 2, correct: 0 },
    ]);
    h.core.onKeyPress(fis3); // FIRST-attempt hit of the follow-up round (target Fis3): roundCorrect
    expect(h.store.saveCalls).toHaveLength(3);
    expect([...h.store.saveCalls[2].days.values()]).toEqual([
      { dateKey: '2026-11-01', total: 3, correct: 1 },
    ]);
  });

  it('writes nothing in free play and on counter resets across game restarts', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onKeyPress(g3); // free play: playNotes only (DD-3)
    expect(h.store.saveCalls).toHaveLength(0);
    h.core.onGameStart(); // countersReset + roundStarted → ONE write for the round
    const writesAfterStart = h.store.saveCalls.length;
    expect(writesAfterStart).toBe(1);
    h.core.onGameStart(); // restart: countersReset again (no write) + roundStarted (write)
    expect(h.store.saveCalls).toHaveLength(2);
  });

  it('uses the injected clock and attributes a round to its START day across midnight', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onGameStart(); // 2026-11-01 15:00 → the round belongs to 2026-11-01 (target F3)
    h.clock.set(new Date(2026, 10, 2, 0, 30, 0)); // midnight passed, round still open
    h.core.onKeyPress(f3); // FIRST-attempt hit: roundCorrect lands on the START day
    expect(h.store.saveCalls).toHaveLength(2);
    expect(h.store.saveCalls[1].days.get('2026-11-01')).toEqual({
      dateKey: '2026-11-01',
      total: 1,
      correct: 1,
    });
    expect(h.store.saveCalls[1].days.get('2026-11-02')).toEqual({
      dateKey: '2026-11-02',
      total: 1, // the follow-up round starts on the new day
      correct: 0,
    });
  });

  it('reports a save failure at most once per session and keeps the session history (DD-15)', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.store.failNextSave = true;
    h.core.onGameStart(); // save fails
    expect(h.view.lastMessage().key).toBe('statisticsSaveFailed');
    expect(h.view.lastHeader().statistics.days.get('2026-11-01')).toEqual({
      dateKey: '2026-11-01',
      total: 1,
      correct: 0,
    }); // session state stays truthful for the session
    h.store.failNextSave = true;
    h.core.onKeyPress(g3);
    h.core.onKeyPress(f3); // another failing save
    expect(
      h.view.messages.filter((message) => message.key === 'statisticsSaveFailed'),
    ).toHaveLength(1); // DD-15: max. 1×/Sitzung
    expect(h.view.lastHeader().game.phase).toBe('firstAttempt'); // game unaffected
  });

  it('updates the open statistics view when a write happens (S8 render path)', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onStatisticsToggled();
    const statisticsRendersBefore = h.view.statisticsSessions.length;
    h.core.onGameStart();
    expect(h.view.statisticsSessions.length).toBe(statisticsRendersBefore + 1);
    expect(h.view.lastStatistics().statistics.days.get('2026-11-01')?.total).toBe(1);
  });
});

describe('S5 statistics load (REQ-069 AC2)', () => {
  it('prunes the history to the 30-day window at load and save (F3, Nutzerentscheid 2026-11-01)', async () => {
    const h = createStatisticsHarness();
    let old = recordStatisticsEvent(EMPTY_STATISTICS, '2026-09-22', 'roundStarted'); // ~40 days back
    old = recordStatisticsEvent(old, '2026-10-31', 'roundStarted');
    h.store.save(old);
    h.core.startSession();
    h.engine.resolveNextPreparation();
    await flushAsync();
    const header = h.view.lastHeader();
    expect(header.statistics.days.has('2026-09-22')).toBe(false); // outside the window
    expect(header.statistics.days.has('2026-10-31')).toBe(true);
    h.core.onGameStart(); // write today → the save prunes again
    expect([...h.store.saveCalls.at(-1)!.days.keys()]).toEqual(['2026-10-31', '2026-11-01']);
  });

  it('loads the stored history at session start', async () => {
    const h = createStatisticsHarness();
    let seeded = recordStatisticsEvent(EMPTY_STATISTICS, '2026-10-31', 'roundStarted'); // 1 total
    seeded = recordStatisticsEvent(seeded, '2026-10-31', 'roundCorrect'); // 1 total, 1 correct
    h.store.save(seeded);
    h.core.startSession();
    h.engine.resolveNextPreparation();
    await flushAsync();
    const header = h.view.lastHeader();
    expect(header.statistics.days.get('2026-10-31')).toEqual({
      dateKey: '2026-10-31',
      total: 1,
      correct: 1,
    });
    expect(header.counters).toEqual({ total: 0, correct: 0 }); // session counters stay zero
  });

  it('treats a load failure as an empty history and reports once (DD-15)', async () => {
    const h = createStatisticsHarness();
    h.store.failLoads = true;
    h.core.startSession();
    expect(h.view.lastMessage().key).toBe('statisticsSaveFailed');
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.view.lastHeader().statistics.days.size).toBe(0);
    expect(h.view.lastHeader().game.phase).toBe('idle'); // game unaffected
  });
});

describe('S9 — statistics view toggle (REQ-067, E11)', () => {
  it('opens and closes the view without touching game, counters or keyboard DOM', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onGameStart(); // open round: counters 0/1, target F3
    const keyboardRendersBefore = h.view.keyboardSessions.length;
    h.core.onStatisticsToggled();
    const openState = h.view.lastStatistics();
    expect(openState.statisticsVisible).toBe(true);
    expect(openState.game.phase).toBe('firstAttempt'); // round stays open (AC2)
    expect(openState.counters).toEqual({ total: 1, correct: 0 });
    h.core.onStatisticsBack();
    const closedState = h.view.lastStatistics();
    expect(closedState.statisticsVisible).toBe(false);
    expect(closedState.game.phase).toBe('firstAttempt'); // still open after returning
    expect(closedState.counters).toEqual({ total: 1, correct: 0 });
    expect(h.view.keyboardSessions.length).toBe(keyboardRendersBefore); // no rebuild (S9)
    // The machine never received an event: the round still expects F3.
    h.core.onKeyPress(f3);
    expect(h.view.lastHeader().counters).toEqual({ total: 2, correct: 1 }); // A-10 hit
  });
});

describe('S10 — statistics delete (REQ-070, DD-14)', () => {
  it('only clears after the inline confirmation; cancel clears nothing', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onKeyPress(f3); // history: 2 total, 1 correct
    h.core.onStatisticsToggled();
    h.core.onStatisticsClearRequested();
    expect(h.view.lastStatistics().statisticsClearPending).toBe(true);
    expect(h.store.clearCalls).toBe(0); // nothing deleted yet (AC1)
    h.core.onStatisticsClearCancelled();
    expect(h.view.lastStatistics().statisticsClearPending).toBe(false);
    expect(h.store.clearCalls).toBe(0);
    expect(h.view.lastStatistics().statistics.days.size).toBe(1); // history intact
    h.core.onStatisticsClearRequested();
    h.core.onStatisticsClearConfirmed();
    expect(h.store.clearCalls).toBe(1);
    expect(h.view.lastStatistics().statistics.days.size).toBe(0); // empty view (AC3)
    expect(h.view.lastStatistics().statisticsClearPending).toBe(false);
    // Session counters and game state stay untouched (AC4).
    expect(h.view.lastStatistics().counters).toEqual({ total: 2, correct: 1 });
    expect(h.view.lastStatistics().game.phase).toBe('firstAttempt');
  });

  it('keeps the history and reports once when the clear fails (DD-15)', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onGameStart();
    h.core.onStatisticsToggled();
    h.store.failClear = true;
    h.core.onStatisticsClearRequested();
    h.core.onStatisticsClearConfirmed();
    expect(h.view.lastMessage().key).toBe('statisticsSaveFailed');
    expect(h.view.lastStatistics().statistics.days.size).toBe(1); // history untouched
    expect(h.view.lastStatistics().statisticsClearPending).toBe(true); // confirmation stays open
    expect(
      h.view.messages.filter((message) => message.key === 'statisticsSaveFailed'),
    ).toHaveLength(1);
  });

  it('backfills the cleared start day on the next first-attempt hit (§11 case 20, REQ-050)', async () => {
    const h = createStatisticsHarness();
    await startReadySession(h);
    h.core.onGameStart(); // round started on 2026-11-01 (target F3)
    h.core.onStatisticsToggled();
    h.core.onStatisticsClearRequested();
    h.core.onStatisticsClearConfirmed(); // history emptied, round stays open (AC4)
    expect(h.view.lastStatistics().statistics.days.size).toBe(0);
    h.core.onStatisticsBack();
    h.core.onKeyPress(f3); // FIRST-attempt hit AFTER the clear
    expect(h.view.lastHeader().counters).toEqual({ total: 2, correct: 1 }); // session counters truthful
    const day = h.view.lastHeader().statistics.days.get('2026-11-01');
    // Backfilled start (1) + roundCorrect + the follow-up round's start (2).
    expect(day).toEqual({ dateKey: '2026-11-01', total: 2, correct: 1 });
    expect(h.store.saveCalls.at(-1)?.days.get('2026-11-01')).toEqual({
      dateKey: '2026-11-01',
      total: 2,
      correct: 1,
    }); // persisted without a throw (C1 regression guard)
  });
});

describe('sound source selection (REQ-072, flow S12)', () => {
  const SOUNDFONT_ID = 'test_instrument';

  it('starts with the bundled tones and never touches the source', async () => {
    const h = createHarness();
    await startReadySession(h);
    expect(h.view.lastHeader().soundSourceId).toBeNull();
    expect(h.engine.soundSourceIds).toHaveLength(0);
  });

  it('switches to a soundfont, stops playback and re-prepares the range', async () => {
    const h = createHarness();
    await startReadySession(h);
    const requestedBefore = h.engine.requestedRanges.length;
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    expect(h.engine.soundSourceIds).toEqual([SOUNDFONT_ID]);
    expect(h.engine.stopPlaybackCalls).toBe(1);
    expect(h.engine.unlockCalls).toBe(0); // a select change is no audio gesture (H2 pattern)
    expect(h.engine.requestedRanges).toHaveLength(requestedBefore + 1);
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13); // full pool from the new source
  });

  it('rehabilitates notes that failed under the previous source (AC3)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.engine.emitNoteError(f3); // broken under the bundled source
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(12);
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13); // markers cleared with the source
  });

  it('treats an identical selection (and the empty string) as a no-op', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    const stopsAfterSwitch = h.engine.stopPlaybackCalls;
    const requestedAfterSwitch = h.engine.requestedRanges.length;
    h.core.onSoundSourceSelected(SOUNDFONT_ID); // identical → no-op
    h.core.onSoundSourceSelected(''); // normalizes to bundled → real switch
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.engine.stopPlaybackCalls).toBe(stopsAfterSwitch + 1); // only the '' switch acted
    expect(h.engine.requestedRanges).toHaveLength(requestedAfterSwitch + 1);
    expect(h.engine.soundSourceIds).toEqual([SOUNDFONT_ID, null]);
  });

  it('ends a running game and auto-restarts after the fresh preparation (AC2-like)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onGameStart(); // 0/1, target F3
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    const interim = h.view.lastHeader();
    expect(interim.game.phase).toBe('idle');
    expect(interim.startPending).toBe(true);
    h.engine.resolveNextPreparation();
    await flushAsync();
    const header = h.view.lastHeader();
    expect(header.counters).toEqual({ total: 1, correct: 0 }); // reset + new round started
    expect(header.game.phase).toBe('firstAttempt');
    expect(header.startPending).toBe(false);
    expect(h.engine.playedOrders).toEqual([[f3], [f3]]); // fresh target order from the new source
  });

  it('stays in free play when no game was active (no auto-start)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.engine.playedOrders).toHaveLength(0);
    expect(h.view.lastHeader().game.phase).toBe('idle');
    expect(h.view.lastHeader().startPending).toBe(false);
  });

  it('reports a source failure once and suppresses per-note blame (AC4)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    h.engine.emitSoundSourceError(); // the real engine latches this on the first failing tone
    h.engine.resolveNextPreparation(enumerateRange(DEFAULT_RANGE)); // every range tone failed
    await flushAsync();
    expect(h.view.messages.map((message) => message.key)).toEqual(['soundfontUnavailable']);
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(0); // tones stay excluded
  });

  it('suppresses the abort message when the target dies with the source (AC4)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    h.engine.resolveNextPreparation(); // preparation succeeds, pool is full
    await flushAsync();
    h.core.onGameStart(); // target F3
    h.engine.emitSoundSourceError();
    h.engine.emitNoteError(f3);
    expect(h.view.messages.map((message) => message.key)).toEqual(['soundfontUnavailable']);
    expect(h.view.lastHeader().game.phase).toBe('idle'); // game still aborted
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(12);
  });

  it('resets the failure latch on the next source switch (AC4)', async () => {
    const h = createHarness();
    await startReadySession(h);
    h.core.onSoundSourceSelected(SOUNDFONT_ID);
    h.engine.resolveNextPreparation();
    await flushAsync();
    h.engine.emitSoundSourceError();
    expect(h.view.messages).toHaveLength(1);
    h.core.onSoundSourceSelected(null); // back to the bundled tones
    h.engine.resolveNextPreparation();
    await flushAsync();
    expect(h.view.lastKeyboard().playableNotes).toHaveLength(13);
    h.engine.emitSoundSourceError(); // a failing source after the switch reports again
    expect(h.view.messages.map((message) => message.key)).toEqual([
      'soundfontUnavailable',
      'soundfontUnavailable',
    ]);
  });
});
