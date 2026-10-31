import { describe, expect, it } from 'vitest';
import { formatNote, midiNumber, type Note } from '../../../src/domain/music/note';
import { DEFAULT_RANGE, enumerateRange } from '../../../src/domain/music/pitch-range';
import {
  reduceGameState,
  type GameTransition,
  type GameState,
  type Random,
} from '../../../src/domain/game/game-machine';

const POOL = enumerateRange(DEFAULT_RANGE); // F3..F4, 13 notes

/** Always picks the first candidate (deterministic target drawing). */
const alwaysFirst: Random = () => 0;

/** Small deterministic PRNG for repetition-free drawing over many rounds. */
function mulberry32(seed: number): Random {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function startGame(notePool: readonly Note[] = POOL, random: Random = alwaysFirst): GameTransition {
  return reduceGameState({ phase: 'idle' }, { kind: 'gameStarted', notePool }, random);
}

describe('gameStarted (from any state)', () => {
  it('enters firstAttempt with the drawn target and resets the counters', () => {
    const transition = startGame();
    expect(transition.state).toEqual({
      phase: 'firstAttempt',
      notePool: POOL,
      targetNote: POOL[0],
      feedback: 'none',
    });
    expect(transition.effects).toEqual([
      { kind: 'counters', event: 'countersReset' },
      { kind: 'counters', event: 'roundStarted' },
      { kind: 'playNotes', notes: [POOL[0]] },
    ]);
  });

  it('also restarts cleanly from a retry state (REQ-047 AC2)', () => {
    const retryState: GameState = {
      phase: 'retry',
      notePool: POOL,
      targetNote: POOL[4],
      feedback: 'missed',
    };
    const transition = reduceGameState(
      retryState,
      { kind: 'gameStarted', notePool: POOL },
      alwaysFirst,
    );
    expect(transition.state.phase).toBe('firstAttempt');
    expect(transition.effects[0]).toEqual({ kind: 'counters', event: 'countersReset' });
  });
});

describe('attempt in idle (free play, DD-3)', () => {
  it('plays the pressed note and leaves the state and counters untouched', () => {
    const state: GameState = { phase: 'idle' };
    const note: Note = { name: 'A', octave: 3 };
    const transition = reduceGameState(state, { kind: 'attempt', note }, alwaysFirst);
    expect(transition.state).toBe(state);
    expect(transition.effects).toEqual([{ kind: 'playNotes', notes: [note] }]);
  });
});

describe('attempt in firstAttempt', () => {
  it('on a hit: starts the next round with roundCorrect before roundStarted and one comparison order', () => {
    const started = startGame();
    const firstTarget = started.state.phase === 'firstAttempt' ? started.state.targetNote : null;
    const transition = reduceGameState(
      started.state,
      { kind: 'attempt', note: firstTarget! },
      alwaysFirst,
    );
    expect(transition.state.phase).toBe('firstAttempt');
    expect(transition.state.phase === 'firstAttempt' && transition.state.feedback).toBe('correct');
    expect(transition.state.phase === 'firstAttempt' && transition.state.targetNote).not.toBeNull();
    expect(transition.effects).toEqual([
      { kind: 'counters', event: 'roundCorrect' },
      { kind: 'counters', event: 'roundStarted' },
      { kind: 'playNotes', notes: [firstTarget, firstTarget, POOL[1]] },
    ]);
  });

  it('on a miss: moves to retry, keeps the target, no counter effects (REQ-045)', () => {
    const started = startGame();
    const target = started.state.phase === 'firstAttempt' ? started.state.targetNote : null;
    const wrong: Note = { name: 'A', octave: 3 };
    const transition = reduceGameState(
      started.state,
      { kind: 'attempt', note: wrong },
      alwaysFirst,
    );
    expect(transition.state).toEqual({
      phase: 'retry',
      notePool: POOL,
      targetNote: target,
      feedback: 'missed',
    });
    expect(transition.effects).toEqual([{ kind: 'playNotes', notes: [target, wrong] }]);
  });
});

describe('attempt in retry (A-10, REQ-043 AC2)', () => {
  const retryState: GameState = {
    phase: 'retry',
    notePool: POOL,
    targetNote: POOL[0],
    feedback: 'missed',
  };

  it('on a hit: starts the next round WITHOUT roundCorrect', () => {
    const transition = reduceGameState(retryState, { kind: 'attempt', note: POOL[0] }, alwaysFirst);
    expect(transition.state.phase).toBe('firstAttempt');
    expect(transition.state.phase === 'firstAttempt' && transition.state.feedback).toBe('correct');
    expect(transition.effects).toEqual([
      { kind: 'counters', event: 'roundStarted' },
      { kind: 'playNotes', notes: [POOL[0], POOL[0], POOL[1]] },
    ]);
    const emitsRoundCorrect = transition.effects.some(
      (effect) => effect.kind === 'counters' && effect.event === 'roundCorrect',
    );
    expect(emitsRoundCorrect).toBe(false);
  });

  it('on a miss: stays in the same retry round with unchanged state', () => {
    const wrong: Note = { name: 'D', octave: 4 };
    const transition = reduceGameState(retryState, { kind: 'attempt', note: wrong }, alwaysFirst);
    expect(transition.state).toBe(retryState);
    expect(transition.effects).toEqual([
      { kind: 'playNotes', notes: [retryState.targetNote, wrong] },
    ]);
  });
});

describe('gameEnded (from any state)', () => {
  it('returns to idle without effects', () => {
    for (const state of [
      { phase: 'idle' } as GameState,
      {
        phase: 'firstAttempt',
        notePool: POOL,
        targetNote: POOL[0],
        feedback: 'none',
      } as GameState,
      {
        phase: 'retry',
        notePool: POOL,
        targetNote: POOL[0],
        feedback: 'missed',
      } as GameState,
    ]) {
      const transition = reduceGameState(state, { kind: 'gameEnded' }, alwaysFirst);
      expect(transition.state).toEqual({ phase: 'idle' });
      expect(transition.effects).toEqual([]);
    }
  });
});

describe('target drawing (REQ-044 AC2)', () => {
  it('never repeats the previous target over many rounds', () => {
    const seeded = mulberry32(20261031);
    let state = startGame(POOL, seeded).state;
    let previousTarget = state.phase === 'firstAttempt' ? state.targetNote : null;
    for (let round = 0; round < 60; round += 1) {
      const transition = reduceGameState(state, { kind: 'attempt', note: previousTarget! }, seeded);
      state = transition.state;
      const nextTarget = state.phase === 'firstAttempt' ? state.targetNote : null;
      expect(midiNumber(nextTarget!)).not.toBe(midiNumber(previousTarget!));
      previousTarget = nextTarget;
    }
  });

  it('alternates deterministically with a two-note pool', () => {
    const smallPool: readonly Note[] = [
      { name: 'F', octave: 3 },
      { name: 'Fis', octave: 3 },
    ];
    let transition = startGame(smallPool, alwaysFirst);
    const firstTarget =
      transition.state.phase === 'firstAttempt' ? transition.state.targetNote : null;
    expect(formatNote(firstTarget!)).toBe('F3');
    for (let round = 0; round < 5; round += 1) {
      transition = reduceGameState(
        transition.state,
        {
          kind: 'attempt',
          note: transition.state.phase === 'firstAttempt' ? transition.state.targetNote : null!,
        },
        alwaysFirst,
      );
      const nextTarget =
        transition.state.phase === 'firstAttempt' ? transition.state.targetNote : null;
      expect(formatNote(nextTarget!)).toBe(round % 2 === 0 ? 'Fis3' : 'F3');
    }
  });

  it('preserves the note pool across rounds', () => {
    const started = startGame();
    const advanced = reduceGameState(
      started.state,
      {
        kind: 'attempt',
        note: started.state.phase === 'firstAttempt' ? started.state.targetNote : null!,
      },
      alwaysFirst,
    );
    expect(advanced.state.phase === 'firstAttempt' && advanced.state.notePool).toBe(POOL);
  });
});
