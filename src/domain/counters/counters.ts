/**
 * Counter events emitted by the game machine as `counters` effects: reset at
 * every game (re)start, `roundStarted` per new target (REQ-050 AC1) and
 * `roundCorrect` only for first-attempt hits (A-10).
 */
export type CounterEvent = 'countersReset' | 'roundStarted' | 'roundCorrect';

/**
 * Session counters per REQ-050/051: `total` counts started rounds (vorgegebene
 * Zieltöne), `correct` counts rounds whose FIRST attempt was correct (A-10).
 */
export interface CounterState {
  readonly total: number;
  readonly correct: number;
}

/** Zeroed counters at session start and at every game (re)start (REQ-047 AC2). */
export const EMPTY_COUNTERS: CounterState = { total: 0, correct: 0 };

/**
 * Applies one counter event. Missed attempts never produce an event
 * (REQ-050 AC1, A-5); `roundCorrect` is only emitted for first-attempt hits
 * (A-10). Throws when the `correct ≤ total` invariant would be violated —
 * that can only be a programming error in the event ordering.
 */
export function advanceCounters(state: CounterState, event: CounterEvent): CounterState {
  const next = applyCounterEvent(state, event);
  if (next.correct > next.total) {
    throw new Error(
      `Counter invariant violated: correct (${next.correct}) exceeds total (${next.total})`,
    );
  }
  return next;
}

function applyCounterEvent(state: CounterState, event: CounterEvent): CounterState {
  switch (event) {
    case 'countersReset':
      return EMPTY_COUNTERS;
    case 'roundStarted':
      return { total: state.total + 1, correct: state.correct };
    case 'roundCorrect':
      return { total: state.total, correct: state.correct + 1 };
    default: {
      const neverEvent: never = event;
      throw new Error(`Unhandled counter event: ${JSON.stringify(neverEvent)}`);
    }
  }
}

/**
 * Accuracy in whole percent, or `null` while no round has been played — the UI
 * renders the neutral element `—` for that case (REQ-053 AC2). Derived value,
 * never stored.
 */
export function accuracyPercentage(state: CounterState): number | null {
  if (state.total === 0) {
    return null;
  }
  return Math.round((state.correct / state.total) * 100);
}
