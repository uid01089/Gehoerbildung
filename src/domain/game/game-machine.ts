import { notesEqual, type Note } from '../music/note';
import type { CounterEvent } from '../counters/counters';

export type { CounterEvent };

/** Outcome of the latest attempt, rendered visually only (REQ-043 AC3, DD-4). */
export type Feedback = 'none' | 'correct' | 'missed';

/**
 * The three discrete game states (architecture.md §6). The first-attempt rule
 * (A-10) lives in the type: a round with the first attempt still pending and a
 * round with at least one miss are different variants — never a boolean flag.
 * `notePool` is the drawing universe fixed at game start (range ∩ available,
 * DD-7); it stays with the round so the follow-up target can be drawn
 * differently (REQ-044 AC2) inside the pure reducer.
 */
export type GameState =
  | { phase: 'idle' }
  | {
      phase: 'firstAttempt';
      notePool: readonly Note[];
      targetNote: Note;
      feedback: 'none' | 'correct';
    }
  | { phase: 'retry'; notePool: readonly Note[]; targetNote: Note; feedback: 'missed' };

/** Injected randomness for target drawing (AA-4); defaults to Math.random. */
export type Random = () => number;

/**
 * Game events (design.md §4.4): explicit start (button or range change, DD-6),
 * every key press as an attempt (DD-3 — also free play), the release of the
 * last held key contact (REQ-042: the target tone replays on release;
 * REQ-065: the free-play release stops the sounding tone — Nutzerentscheid
 * 2026-10-31), and a core-decided end (abort, range change interim, broken
 * target). Like the note pool (DD-7), the reference tone (REQ-071) travels
 * with the events that produce target playback — the machine stays
 * configuration-free.
 */
export type GameEvent =
  | { kind: 'gameStarted'; notePool: readonly Note[]; referenceNote: Note | null }
  | { kind: 'attempt'; note: Note }
  | { kind: 'keyReleased'; referenceNote: Note | null }
  | { kind: 'gameEnded' };

/**
 * Effects executed by the app core (E7); the machine itself stays pure. At
 * most one playback order is emitted per transition (DD-5). Since the
 * Nutzerentscheid 2026-10-31 every normal-flow order is SINGLE-note (REQ-042):
 * the pressed tone on press — the engine's slot-sequence machinery only
 * carries a two-note order when a reference tone is active (REQ-071: the
 * reference precedes the target as the FIRST slot of the same order; without
 * a reference the order stays single-note). `stopPlayback` stops the running
 * playback without a follow-up order (free-play release, REQ-065 AC2/D10) and
 * is no playback order itself.
 */
export type GameEffect =
  | { kind: 'playNotes'; notes: readonly Note[] }
  | { kind: 'counters'; event: CounterEvent }
  | { kind: 'stopPlayback' };

/** Pure transition result: next state plus effects in execution order. */
export interface GameTransition {
  readonly state: GameState;
  readonly effects: readonly GameEffect[];
}

type ActiveRoundState = Extract<GameState, { phase: 'firstAttempt' | 'retry' }>;

/**
 * Pure game-state reducer following the transition table (design.md §4.5):
 * the FIRST attempt of a round decides "richtig erkannt" (A-10) — a correct
 * retry starts the next round without `roundCorrect`.
 */
export function reduceGameState(
  state: GameState,
  event: GameEvent,
  random: Random,
): GameTransition {
  switch (event.kind) {
    case 'gameStarted': {
      const targetNote = drawTargetNote(event.notePool, null, random);
      return {
        state: {
          phase: 'firstAttempt',
          notePool: event.notePool,
          targetNote,
          feedback: 'none',
        },
        effects: [
          { kind: 'counters', event: 'countersReset' },
          { kind: 'counters', event: 'roundStarted' },
          { kind: 'playNotes', notes: targetOrder(event.referenceNote, targetNote) },
        ],
      };
    }
    case 'gameEnded':
      return { state: { phase: 'idle' }, effects: [] };
    case 'attempt':
      return reduceAttempt(state, event.note, random);
    case 'keyReleased':
      // Release of the last held key contact (Nutzerentscheid 2026-10-31):
      // during an open round the target tone sounds again (REQ-042 AC2) —
      // preceded by the reference tone when one is active (REQ-071); in
      // free play no reference tone exists, so the release stops the sounding
      // pressed tone via the stopPlayback effect (REQ-065 AC2, D10). The
      // state never changes.
      return state.phase === 'idle'
        ? { state, effects: [{ kind: 'stopPlayback' }] }
        : {
            state,
            effects: [
              { kind: 'playNotes', notes: targetOrder(event.referenceNote, state.targetNote) },
            ],
          };
    default: {
      const neverEvent: never = event;
      throw new Error(`Unhandled game event kind: ${JSON.stringify(neverEvent)}`);
    }
  }
}

function reduceAttempt(state: GameState, note: Note, random: Random): GameTransition {
  switch (state.phase) {
    case 'idle':
      // Free play: play the pressed note; counters stay untouched (REQ-047 AC1).
      return { state, effects: [{ kind: 'playNotes', notes: [note] }] };
    case 'firstAttempt':
      if (notesEqual(note, state.targetNote)) {
        return restartRound(state, note, random, true);
      }
      // Pressed tone has priority: it alone sounds immediately (REQ-042,
      // Nutzerentscheid 2026-10-31 — no target-first comparison order).
      return {
        state: {
          phase: 'retry',
          notePool: state.notePool,
          targetNote: state.targetNote,
          feedback: 'missed',
        },
        effects: [{ kind: 'playNotes', notes: [note] }],
      };
    case 'retry':
      if (notesEqual(note, state.targetNote)) {
        return restartRound(state, note, random, false);
      }
      // Same round stays open; feedback stays 'missed' (REQ-045, REQ-050 AC1).
      // The pressed tone alone sounds (REQ-042); the target replays on release.
      return { state, effects: [{ kind: 'playNotes', notes: [note] }] };
    default: {
      const neverState: never = state;
      throw new Error(`Unhandled game state phase: ${JSON.stringify(neverState)}`);
    }
  }
}

/**
 * Ends the current round and starts the next one: new target ≠ previous
 * target (REQ-044 AC2), `roundCorrect` only when the first attempt was
 * correct (A-10). Playback is one single-note order playing the pressed
 * (correct) tone immediately (REQ-042, Nutzerentscheid 2026-10-31 — formerly
 * the three-tone sequence [target, attempt, next] as one order, DD-5). The
 * target replay happens on key release, which then replays the NEW target.
 */
function restartRound(
  state: ActiveRoundState,
  attemptedNote: Note,
  random: Random,
  countsAsCorrect: boolean,
): GameTransition {
  const nextTargetNote = drawTargetNote(state.notePool, state.targetNote, random);
  const effects: GameEffect[] = [];
  if (countsAsCorrect) {
    effects.push({ kind: 'counters', event: 'roundCorrect' });
  }
  effects.push({ kind: 'counters', event: 'roundStarted' });
  effects.push({ kind: 'playNotes', notes: [attemptedNote] });
  return {
    state: {
      phase: 'firstAttempt',
      notePool: state.notePool,
      targetNote: nextTargetNote,
      feedback: 'correct',
    },
    effects,
  };
}

/**
 * Draws the next target note uniformly from the pool, excluding the previous
 * target if one exists. Throws when fewer than two candidates remain — the
 * app core guarantees `notePool.length ≥ 2` (design.md §7 Guard).
 */
function drawTargetNote(notePool: readonly Note[], excludeNote: Note | null, random: Random): Note {
  const candidates =
    excludeNote === null ? notePool : notePool.filter((note) => !notesEqual(note, excludeNote));
  if (candidates.length === 0) {
    throw new Error(
      'Cannot draw a target note: the note pool needs at least two distinct playable notes',
    );
  }
  const index = Math.min(Math.floor(random() * candidates.length), candidates.length - 1);
  return candidates[index];
}

/**
 * Target playback order (REQ-071, H1): with an active reference tone the
 * reference precedes the target as the first slot of the same order (one
 * Ablöse, REQ-022 — never two tones at once); without one the order stays the
 * single-note order of the Nutzerentscheid 2026-10-31. Pressed tones are
 * never affected — the reference sounds only before target playback.
 */
function targetOrder(referenceNote: Note | null, targetNote: Note): readonly Note[] {
  return referenceNote === null ? [targetNote] : [referenceNote, targetNote];
}
