import { advanceCounters, EMPTY_COUNTERS } from '../domain/counters/counters';
import { reduceGameState, type GameEvent, type Random } from '../domain/game/game-machine';
import { formatNote, isBlackKey, midiNumber, notesEqual, type Note } from '../domain/music/note';
import {
  DEFAULT_RANGE,
  enumerateRange,
  validateRange,
  type PitchRange,
} from '../domain/music/pitch-range';
import type {
  AppCore as AppCoreContract,
  AppView,
  AudioEngine,
  NoteCatalog,
  SessionState,
} from './types';

/** Dependencies injected by the composition root (design.md §3.3). */
export interface AppCoreDependencies {
  readonly catalog: NoteCatalog;
  readonly engine: AudioEngine;
  readonly view: AppView;
  readonly random: Random;
}

function rangesEqual(a: PitchRange, b: PitchRange): boolean {
  return (
    midiNumber(a.lowestNote) === midiNumber(b.lowestNote) &&
    midiNumber(a.highestNote) === midiNumber(b.highestNote)
  );
}

/**
 * Application core (E7 mediator) implementing the {@link AppCoreContract}:
 * owns the session state, translates UI events into game-machine events,
 * executes machine effects in order, and keeps `playableNotes` as the range
 * intersected with verified-available notes and the halftones inclusion
 * (manifest presence ∩ decode success ∩ halftones toggle, DD-7). All
 * dependencies are constructor-injected; state stays private — the UI only
 * ever sees rendered projections.
 */
export class AppCore implements AppCoreContract {
  private readonly engine: AudioEngine;
  private readonly view: AppView;
  private readonly random: Random;
  private readonly availableNoteKeys: ReadonlySet<string>;
  private readonly unavailableNoteKeys = new Set<string>();
  private session: SessionState = {
    range: DEFAULT_RANGE,
    game: { phase: 'idle' },
    counters: EMPTY_COUNTERS,
    playableNotes: [],
    labelsVisible: true,
    halftonesIncluded: true, // REQ-066 default: black keys included, session-only (REQ-056)
    startPending: false,
  };
  private preparationRunId = 0;
  private completedPreparationRunId = 0;

  /** @param dependencies catalog, engine, view and randomness (AA-4) */
  constructor(dependencies: AppCoreDependencies) {
    this.engine = dependencies.engine;
    this.view = dependencies.view;
    this.random = dependencies.random;
    this.availableNoteKeys = new Set(dependencies.catalog.availableNotes().map(formatNote));
    dependencies.engine.onNoteError((note) => this.handleNoteError(note));
  }

  /** Flow S5: initial session with the default range (REQ-035). */
  startSession(): void {
    this.render();
    this.beginPreparation(this.session.range);
  }

  /** Flow S2: start button — also restarts a running game (REQ-047 AC2/AC3). */
  onGameStart(): void {
    this.engine.unlock();
    if (this.isPreparationRunning() || this.session.startPending) {
      // A start during preparation is never lost; it fires once ready (§11 case 7).
      this.session = { ...this.session, startPending: true };
      this.view.renderHeader(this.session);
      return;
    }
    if (this.session.playableNotes.length < 2) {
      this.view.showMessage('tooFewPlayableNotes');
      return;
    }
    this.dispatch({ kind: 'gameStarted', notePool: this.session.playableNotes });
  }

  /** Flows S1/S3: every key press, in free play and during a round (DD-3). */
  onKeyPress(note: Note): void {
    this.engine.unlock();
    if (!this.isPlayable(note)) {
      // No silent key press: the message names the cause (REQ-020 AC2).
      this.view.showMessage('noteUnavailable', note);
      return;
    }
    this.dispatch({ kind: 'attempt', note });
  }

  /**
   * Release of the last held key contact (REQ-042/REQ-065, Nutzerentscheid
   * 2026-10-31): during an open round the target note is replayed (the
   * Ablöse cuts a still-sounding pressed tone); in free play the release
   * stops the sounding pressed tone (stopPlayback effect, D10). No unlock
   * needed — the release belongs to the same gesture as the press that
   * already unlocked.
   */
  onKeyRelease(): void {
    this.dispatch({ kind: 'keyReleased' });
  }

  /**
   * Abort button (REQ-064, flow S6): ends the running game and returns to
   * free play. Defensive no-op when no round is open and no start is pending
   * (§11 case 13). Otherwise `startPending` is cleared BEFORE the dispatch so
   * the single renderHeader inside it already reflects the discarded start
   * (D4/D6); `gameEnded` brings the machine back to idle with no effects —
   * the return to free play clears the round feedback (AC6) and leaves the
   * counters untouched (D3, AC5). The running playback is then stopped
   * directly on the engine (D5, DD-10) — no machine effect, no unlock (an
   * abort is no audio gesture and starts nothing).
   */
  onGameAbort(): void {
    if (this.session.game.phase === 'idle' && !this.session.startPending) {
      return; // nothing to abort
    }
    this.session = { ...this.session, startPending: false };
    this.dispatch({ kind: 'gameEnded' });
    this.engine.stopPlayback();
  }

  /** Flow S4: range selection with validation and game restart (REQ-031/032). */
  onRangeSelected(range: PitchRange): void {
    this.engine.unlock();
    const validation = validateRange(range);
    if (validation.outcome === 'invalid') {
      this.view.showMessage(
        validation.reason === 'lowerAboveUpper' ? 'rangeReversed' : 'rangeTooShort',
      );
      // The previous valid setting stays active; controls re-sync (REQ-031 AC3).
      this.view.renderHeader(this.session);
      return;
    }
    if (rangesEqual(range, this.session.range)) {
      this.view.renderHeader(this.session); // identical selection: no change, no restart
      return;
    }
    const gameWasActive = this.session.game.phase !== 'idle';
    if (gameWasActive) {
      this.dispatch({ kind: 'gameEnded' }); // round interim = free play (DD-6)
    }
    this.session = {
      ...this.session,
      range,
      startPending: this.session.startPending || gameWasActive,
    };
    this.view.renderHeader(this.session);
    this.view.renderKeyboard(this.session); // immediate rebuild without reload (REQ-032 AC1)
    this.engine.stopPlayback();
    this.beginPreparation(range);
  }

  /** Label visibility toggle; display-only, not persisted (REQ-063). */
  onLabelsToggled(): void {
    this.session = { ...this.session, labelsVisible: !this.session.labelsVisible };
    this.view.renderHeader(this.session); // keeps the toggle control in sync
    this.view.renderKeyboard(this.session);
  }

  /**
   * Halftones toggle (REQ-066, flow S7, E1–E5; DD-11): mirrors
   * `onRangeSelected` minus `beginPreparation`. The checkbox click is a user
   * gesture (unlock, like onRangeSelected); the flip follows the
   * onLabelsToggled pattern; an open round ends via `gameEnded` (round
   * interim = free play, DD-6 analogue) and the pool is recomputed through
   * the central filter. Every applied toggle change stops the running
   * playback (S4 precedent). When a round was open, a NEW game starts
   * synchronously with the filtered pool (A-11 — counters reset via the
   * gameStarted transition) or, with fewer than two playable notes, the
   * start guard shows its message without a counter reset (E5); in idle
   * nothing starts (AC4). No preparation is needed: `prepareRange` always
   * enumerates the full range and the buffer cache keeps every range tone
   * (AA-7); a running preparation's completion handler recomputes through
   * the same filter and resolves a pending start with the filtered pool.
   */
  onHalftonesToggled(): void {
    this.engine.unlock(); // checkbox click is a user gesture (like onRangeSelected)
    this.session = { ...this.session, halftonesIncluded: !this.session.halftonesIncluded };
    const gameWasActive = this.session.game.phase !== 'idle';
    if (gameWasActive) {
      this.dispatch({ kind: 'gameEnded' }); // round interim = free play (DD-6 analogue)
    }
    this.session = {
      ...this.session,
      playableNotes: this.computePlayableNotes(this.session.range),
    };
    this.view.renderHeader(this.session);
    this.view.renderKeyboard(this.session); // the signature covers the toggle → rebuild
    this.engine.stopPlayback(); // S4 precedent: every actual configuration change stops
    if (gameWasActive) {
      if (this.session.playableNotes.length >= 2) {
        this.dispatch({ kind: 'gameStarted', notePool: this.session.playableNotes });
      } else {
        this.view.showMessage('tooFewPlayableNotes'); // E5: start guard, no counter reset
        this.view.renderHeader(this.session);
      }
    }
  }

  private isPreparationRunning(): boolean {
    return this.preparationRunId !== this.completedPreparationRunId;
  }

  private isPlayable(note: Note): boolean {
    const key = formatNote(note);
    return this.session.playableNotes.some((playable) => formatNote(playable) === key);
  }

  private computePlayableNotes(range: PitchRange): readonly Note[] {
    // Central pool filter (REQ-066 AC2, E2): range ∩ available ∩ not broken ∩
    // halftones inclusion — the halftones bit applies FIRST so deselected
    // black keys are never playable anywhere (no free-play sound, never a
    // target).
    return enumerateRange(range).filter((note) => {
      if (!this.session.halftonesIncluded && isBlackKey(note)) {
        return false;
      }
      const key = formatNote(note);
      return this.availableNoteKeys.has(key) && !this.unavailableNoteKeys.has(key);
    });
  }

  private render(): void {
    this.view.renderHeader(this.session);
    this.view.renderKeyboard(this.session);
  }

  /** Executes machine effects in order, then renders the header once (§7.3). */
  private dispatch(event: GameEvent): void {
    const transition = reduceGameState(this.session.game, event, this.random);
    let counters = this.session.counters;
    for (const effect of transition.effects) {
      switch (effect.kind) {
        case 'playNotes':
          this.engine.playNotes(effect.notes);
          break;
        case 'stopPlayback':
          this.engine.stopPlayback();
          break;
        case 'counters':
          counters = advanceCounters(counters, effect.event);
          break;
        default: {
          const neverEffect: never = effect;
          throw new Error(`Unhandled game effect kind: ${JSON.stringify(neverEffect)}`);
        }
      }
    }
    this.session = { ...this.session, game: transition.state, counters };
    this.view.renderHeader(this.session);
  }

  /**
   * Kicks off a range preparation. Stale results are discarded via run ids:
   * only the latest preparation applies (design.md §8).
   */
  private beginPreparation(range: PitchRange): void {
    this.preparationRunId += 1;
    const runId = this.preparationRunId;
    void this.engine.prepareRange(range).then((preparation) => {
      if (runId !== this.preparationRunId) {
        return; // superseded by a newer preparation — discard this result
      }
      this.completedPreparationRunId = runId;
      for (const failedNote of preparation.failedNotes) {
        this.unavailableNoteKeys.add(formatNote(failedNote));
        this.view.showMessage('noteUnavailable', failedNote);
      }
      this.session = {
        ...this.session,
        playableNotes: this.computePlayableNotes(this.session.range),
      };
      if (this.session.startPending) {
        this.session = { ...this.session, startPending: false };
        if (this.session.playableNotes.length >= 2) {
          this.dispatch({ kind: 'gameStarted', notePool: this.session.playableNotes });
        } else {
          this.view.showMessage('tooFewPlayableNotes');
          this.view.renderHeader(this.session);
        }
      }
      this.view.renderKeyboard(this.session);
    });
  }

  /** Broken note: message + exclusion; aborts the game if it was the target. */
  private handleNoteError(note: Note): void {
    this.unavailableNoteKeys.add(formatNote(note));
    this.session = {
      ...this.session,
      playableNotes: this.computePlayableNotes(this.session.range),
    };
    this.view.showMessage('noteUnavailable', note);
    const game = this.session.game;
    if (game.phase !== 'idle' && notesEqual(game.targetNote, note)) {
      this.dispatch({ kind: 'gameEnded' });
      this.view.showMessage('gameAbortedTargetUnavailable');
    }
    this.view.renderHeader(this.session);
    this.view.renderKeyboard(this.session);
  }
}
