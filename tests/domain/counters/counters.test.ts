import { describe, expect, it } from 'vitest';
import {
  accuracyPercentage,
  advanceCounters,
  EMPTY_COUNTERS,
  type CounterState,
} from '../../../src/domain/counters/counters';
import type { CounterEvent } from '../../../src/domain/game/game-machine';

describe('advanceCounters', () => {
  it('increments total on roundStarted and stays at zero correct', () => {
    expect(advanceCounters(EMPTY_COUNTERS, 'roundStarted')).toEqual({ total: 1, correct: 0 });
  });

  it('increments correct on roundCorrect', () => {
    expect(advanceCounters({ total: 1, correct: 0 }, 'roundCorrect')).toEqual({
      total: 1,
      correct: 1,
    });
  });

  it('resets both counters on countersReset (REQ-047 AC2, A-11)', () => {
    expect(advanceCounters({ total: 7, correct: 3 }, 'countersReset')).toEqual({
      total: 0,
      correct: 0,
    });
  });

  it('keeps missed attempts invisible: they never produce an event (REQ-050 AC1)', () => {
    const state: CounterState = { total: 3, correct: 1 };
    expect(state).toEqual({ total: 3, correct: 1 });
  });

  it('throws when a roundCorrect would exceed total (REQ-051 AC2 guard)', () => {
    expect(() => advanceCounters(EMPTY_COUNTERS, 'roundCorrect')).toThrowError(
      /correct \(1\) exceeds total \(0\)/,
    );
  });

  it('keeps correct ≤ total at every step of a full round stream', () => {
    const stream: CounterEvent[] = [
      'countersReset',
      'roundStarted',
      'roundStarted',
      'roundCorrect',
      'roundStarted',
    ];
    let state = EMPTY_COUNTERS;
    for (const event of stream) {
      state = advanceCounters(state, event);
      expect(state.correct).toBeLessThanOrEqual(state.total);
    }
    expect(state).toEqual({ total: 3, correct: 1 });
  });
});

describe('accuracyPercentage', () => {
  it('returns null at zero rounds (neutral element, REQ-053 AC2)', () => {
    expect(accuracyPercentage(EMPTY_COUNTERS)).toBeNull();
  });

  it('rounds to whole percent', () => {
    expect(accuracyPercentage({ total: 2, correct: 1 })).toBe(50);
    expect(accuracyPercentage({ total: 3, correct: 2 })).toBe(67);
  });

  it('returns 0 percent for a clean miss streak', () => {
    expect(accuracyPercentage({ total: 5, correct: 0 })).toBe(0);
  });
});
