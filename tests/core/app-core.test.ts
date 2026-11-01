import { describe, expect, it } from 'vitest';
import { AppCore, type AppCoreDependencies } from '../../src/core/app-core';
import type { NoteCatalog } from '../../src/core/types';
import { formatNote, type Note, type NoteName } from '../../src/domain/music/note';
import { DEFAULT_RANGE, enumerateRange, type PitchRange } from '../../src/domain/music/pitch-range';
import { FakeAppView, FakeAudioEngine, flushAsync } from './fakes';

const n = (name: NoteName, octave: number): Note => ({ name, octave });

/** Catalog spans F3..F5 so range changes stay inside available tones. */
const CATALOG_NOTES = enumerateRange({
  lowestNote: n('F', 3),
  highestNote: n('F', 5),
});

const f3 = n('F', 3);
const fis3 = n('Fis', 3);
const g3 = n('G', 3);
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
