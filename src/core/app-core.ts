import { advanceCounters, EMPTY_COUNTERS } from '../domain/counters/counters';
import { reduceGameState, type GameEvent, type Random } from '../domain/game/game-machine';
import { formatNote, isBlackKey, midiNumber, notesEqual, type Note } from '../domain/music/note';
import {
  DEFAULT_RANGE,
  enumerateRange,
  validateRange,
  type PitchRange,
} from '../domain/music/pitch-range';
import {
  EMPTY_STATISTICS,
  localDateKey,
  pruneToWindow,
  recordStatisticsEvent,
  type StatisticsData,
} from '../domain/statistics/statistics';
import { InMemoryStatisticsStore } from '../infrastructure/statistics-storage';
import type {
  AppCore as AppCoreContract,
  AppView,
  AudioEngine,
  Clock,
  NoteCatalog,
  SessionState,
  StatisticsStore,
} from './types';

/** Dependencies injected by the composition root (design.md §3.3). */
export interface AppCoreDependencies {
  readonly catalog: NoteCatalog;
  readonly engine: AudioEngine;
  readonly view: AppView;
  readonly random: Random;
  /** Statistics persistence (REQ-069, E10); defaults to an in-memory store. */
  readonly statisticsStore?: StatisticsStore;
  /** Local day boundary source (AA-8/DD-13); defaults to the real clock. */
  readonly clock?: Clock;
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
 * (manifest presence ∩ decode success ∩ halftones toggle, DD-7). The
 * reference tone (REQ-071) is a pure session field the core hands to the
 * machine with every target-producing event (DD-7 pattern) and prunes
 * whenever it loses playability (H3). All
 * dependencies are constructor-injected; state stays private — the UI only
 * ever sees rendered projections.
 */
export class AppCore implements AppCoreContract {
  private readonly engine: AudioEngine;
  private readonly view: AppView;
  private readonly random: Random;
  private readonly statisticsStore: StatisticsStore;
  private readonly clock: Clock;
  private readonly availableNoteKeys: ReadonlySet<string>;
  private readonly unavailableNoteKeys = new Set<string>();
  /** DD-15: the storage-failure message is shown at most once per session. */
  private statisticsErrorReported = false;
  /**
   * Set when the engine reported a sound-source failure (REQ-072 AC4): the
   * root-cause message is then already shown and per-note failure messages
   * are suppressed (the tones themselves are still excluded). Reset only on
   * a sound source switch — the engine's latch is per source as well.
   */
  private soundSourceFailureReported = false;
  private session: SessionState = {
    range: DEFAULT_RANGE,
    game: { phase: 'idle' },
    counters: EMPTY_COUNTERS,
    playableNotes: [],
    labelsVisible: true,
    halftonesIncluded: true, // REQ-066 default: black keys included, session-only (REQ-056)
    referenceNote: null, // REQ-071 default: no reference tone, session-only (REQ-056, H2)
    soundSourceId: null, // REQ-072 default: bundled catalog tones, session-only (REQ-056)
    startPending: false,
    statisticsVisible: false, // REQ-067 (E11): the main view is shown first
    statisticsClearPending: false, // REQ-070 AC1 (DD-14): no confirmation open
    statistics: EMPTY_STATISTICS, // REQ-069: loaded at session start (S5)
  };
  private preparationRunId = 0;
  private completedPreparationRunId = 0;
  /**
   * Day key of the OPEN round (S8): a `roundCorrect` is attributed to the day
   * its round STARTED, so a round crossing midnight never splits and the
   * per-day invariant `correct ≤ total` always holds (DD-13, §11 case 18).
   */
  private openRoundDateKey: string | null = null;

  /** @param dependencies catalog, engine, view, randomness (AA-4), statistics store (E10) and clock (AA-8) */
  constructor(dependencies: AppCoreDependencies) {
    this.engine = dependencies.engine;
    this.view = dependencies.view;
    this.random = dependencies.random;
    this.statisticsStore = dependencies.statisticsStore ?? new InMemoryStatisticsStore();
    this.clock = dependencies.clock ?? (() => new Date());
    this.availableNoteKeys = new Set(dependencies.catalog.availableNotes().map(formatNote));
    dependencies.engine.onNoteError((note) => this.handleNoteError(note));
    dependencies.engine.onSoundSourceError(() => this.handleSoundSourceError());
  }

  /**
   * Flow S5: initial session with the default range (REQ-035). The statistics
   * history is loaded once from the store (REQ-069 AC2); a read failure is
   * treated as an empty history and reported once (DD-15) without touching
   * game or counters.
   */
  startSession(): void {
    const loadResult = this.statisticsStore.load();
    if (loadResult.kind === 'ok') {
      // G3 window: a history written before the window rule shrinks to the
      // last 30 days at load; the next save persists the pruned form.
      this.session = {
        ...this.session,
        statistics: pruneToWindow(loadResult.data, this.todayKey()),
      };
    } else {
      this.reportStatisticsError(); // DD-15: max. 1x/session, game unaffected
    }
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
    this.dispatch({
      kind: 'gameStarted',
      notePool: this.session.playableNotes,
      referenceNote: this.session.referenceNote,
    });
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
    this.dispatch({ kind: 'keyReleased', referenceNote: this.session.referenceNote });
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
    // REQ-071 AC5 (H3): a reference outside the new range falls back to none —
    // availability inside the range is pruned at preparation completion.
    this.pruneReference(enumerateRange(range));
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
    this.pruneReference(this.session.playableNotes); // REQ-071 AC5: outside the pool → none
    this.view.renderHeader(this.session);
    this.view.renderKeyboard(this.session); // the signature covers the toggle → rebuild
    this.engine.stopPlayback(); // S4 precedent: every actual configuration change stops
    if (gameWasActive) {
      if (this.session.playableNotes.length >= 2) {
        this.dispatch({
          kind: 'gameStarted',
          notePool: this.session.playableNotes,
          referenceNote: this.session.referenceNote,
        });
      } else {
        this.view.showMessage('tooFewPlayableNotes'); // E5: start guard, no counter reset
        this.view.renderHeader(this.session);
      }
    }
  }

  /**
   * Reference tone selection (REQ-071, flow S11, H1–H3): stores the note that
   * is sounded before every target playback; `null` = none (default). Pure
   * session-field update following the onLabelsToggled pattern: NO game
   * restart, no counter change, no playback stop and no keyboard rebuild —
   * the setting takes effect on the NEXT target order (AC4). An identical
   * selection is a no-op (no render). A note outside the current playable
   * pool is rejected defensively (the view already disables such options,
   * AC3); no unlock — a select change is no audio gesture and never plays.
   */
  onReferenceSelected(note: Note | null): void {
    if (note !== null && !this.isPlayable(note)) {
      return;
    }
    const current = this.session.referenceNote;
    if (
      (note === null && current === null) ||
      (note !== null && current !== null && notesEqual(note, current))
    ) {
      return; // identical selection: no change, no render
    }
    this.session = { ...this.session, referenceNote: note };
    this.view.renderHeader(this.session); // re-syncs the select control (DD-4)
  }

  /**
   * Sound source selection (REQ-072, flow S12): switches between the bundled
   * catalog tones (`null`, the default) and a soundfont instrument. Mirrors
   * the onRangeSelected flow minus validation: an open round ends (round
   * interim = free play, DD-6 analogue) and a NEW game auto-starts once the
   * fresh preparation completes with the recomputed pool (startPending).
   * Previously unavailable notes are rehabilitated — their failure markers
   * belong to the previous source. No unlock (a select change is no audio
   * gesture, H2 pattern); an identical selection is a no-op.
   */
  onSoundSourceSelected(sourceId: string | null): void {
    const normalized = sourceId === '' ? null : sourceId;
    if (normalized === this.session.soundSourceId) {
      return; // identical selection: no change, no render (REQ-063 pattern)
    }
    const gameWasActive = this.session.game.phase !== 'idle';
    if (gameWasActive) {
      this.dispatch({ kind: 'gameEnded' }); // round interim = free play (DD-6 analogue)
    }
    this.session = {
      ...this.session,
      soundSourceId: normalized,
      startPending: this.session.startPending || gameWasActive,
    };
    this.soundSourceFailureReported = false;
    this.unavailableNoteKeys.clear(); // markers belong to the previous source (REQ-072 AC3)
    this.view.renderHeader(this.session); // pool re-syncs at preparation completion
    this.engine.stopPlayback(); // S4/DD-10 precedent: every configuration change stops
    this.engine.setSoundSource(normalized);
    this.beginPreparation(this.session.range);
  }

  /**
   * Statistics button (REQ-067, flow S9, E11): flips to the statistics view.
   * Deliberately NOT a machine event — game state, counters, startPending and
   * playback stay exactly as they are (session invariance, AC2); no unlock
   * (opening a view is no audio gesture).
   */
  onStatisticsToggled(): void {
    this.session = { ...this.session, statisticsVisible: true };
    this.view.renderStatistics(this.session);
  }

  /** Back button of the statistics view (REQ-067 AC1): returns to the main view. */
  onStatisticsBack(): void {
    this.session = { ...this.session, statisticsVisible: false, statisticsClearPending: false };
    this.view.renderStatistics(this.session); // hides the statistics view again
    this.view.renderHeader(this.session); // re-syncs the main view (DD-4 projection)
  }

  /**
   * Delete button (REQ-070 AC1, DD-14): opens the inline confirmation. No
   * window.confirm — the pending state is a core field and renders as
   * confirm/cancel buttons (testable with FakeAppView, §12.1).
   */
  onStatisticsClearRequested(): void {
    this.session = { ...this.session, statisticsClearPending: true };
    this.view.renderStatistics(this.session);
  }

  /** Cancelled delete (REQ-070 AC1): closes the confirmation without clearing. */
  onStatisticsClearCancelled(): void {
    this.session = { ...this.session, statisticsClearPending: false };
    this.view.renderStatistics(this.session);
  }

  /**
   * Confirmed delete (REQ-070 AC2/AC3, flow S10): permanently clears the
   * store; on success the session history empties too and the view shows the
   * empty state (F7). Session counters, game state and settings stay
   * untouched (AC4 — deliberately unlike the abort button, REQ-064/D3). On a
   * storage error the history stays and the failure is reported (DD-15).
   */
  onStatisticsClearConfirmed(): void {
    const result = this.statisticsStore.clear();
    if (result.kind === 'error') {
      this.reportStatisticsError();
      return; // damaged persistence: keep history + confirmation open
    }
    this.session = { ...this.session, statistics: EMPTY_STATISTICS, statisticsClearPending: false };
    this.view.renderStatistics(this.session); // empty view (REQ-068 AC4)
  }

  /** DD-15: storage failures never affect the game; message at most once per session. */
  private reportStatisticsError(): void {
    if (this.statisticsErrorReported) {
      return;
    }
    this.statisticsErrorReported = true;
    this.view.showMessage('statisticsSaveFailed');
  }

  /**
   * Flow S8 (REQ-069 AC1, F6): persists the updated day values immediately
   * after each counter change, pruned to the 30-day window (F3 — the store
   * keeps only days the view can show). `statistics` in the session state
   * stays truthful for the session even when the persistence fails (DD-15).
   */
  private saveStatistics(statistics: StatisticsData): void {
    const windowed = pruneToWindow(statistics, this.todayKey());
    this.session = { ...this.session, statistics: windowed };
    const result = this.statisticsStore.save(windowed);
    if (result.kind === 'error') {
      this.reportStatisticsError();
    }
  }

  /** Today's local day key (AA-8/DD-13) — single clock access point (S8/S5). */
  private todayKey(): string {
    return localDateKey(this.clock());
  }

  private isPreparationRunning(): boolean {
    return this.preparationRunId !== this.completedPreparationRunId;
  }

  private isPlayable(note: Note): boolean {
    const key = formatNote(note);
    return this.session.playableNotes.some((playable) => formatNote(playable) === key);
  }

  /**
   * REQ-071 AC5 (H3): whenever the playable pool shrinks below the chosen
   * reference (range change, halftones toggle, load/decode failure) the
   * selection falls back to none — silently; the triggering event (note
   * error, pool change) already explains itself (NFR-007). Returns whether
   * the selection changed so callers can render the pruned control state.
   */
  private pruneReference(pool: readonly Note[]): boolean {
    const reference = this.session.referenceNote;
    if (reference === null) {
      return false;
    }
    const key = formatNote(reference);
    if (!pool.some((note) => formatNote(note) === key)) {
      this.session = { ...this.session, referenceNote: null };
      return true;
    }
    return false;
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

  /**
   * Executes machine effects in order, then renders the header once (§7.3).
   * Counter effects also drive the statistics projection (S8, §5.1): the SAME
   * `roundStarted`/`roundCorrect` events increment the day values and are
   * persisted immediately (F6) — no second counting logic. `countersReset`
   * never touches the statistics (day values are cumulative across games).
   */
  private dispatch(event: GameEvent): void {
    const transition = reduceGameState(this.session.game, event, this.random);
    let counters = this.session.counters;
    let statistics = this.session.statistics;
    let statisticsDirty = false;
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
          if (effect.event === 'roundStarted') {
            // A round belongs to the day it started (DD-13, §11 case 18).
            this.openRoundDateKey = this.todayKey();
            statistics = recordStatisticsEvent(statistics, this.openRoundDateKey, 'roundStarted');
            statisticsDirty = true;
          } else if (effect.event === 'roundCorrect') {
            // REQ-070 interaction (§11 case 20): a REQ-070 clear during an
            // open round removes the round's start day from the history — a
            // bare roundCorrect would violate the per-day invariant. The
            // round DID happen (REQ-050): backfill its start, then count it.
            const roundDateKey = this.openRoundDateKey ?? this.todayKey();
            if (!statistics.days.has(roundDateKey)) {
              statistics = recordStatisticsEvent(statistics, roundDateKey, 'roundStarted');
            }
            // Same event, same rule as advanceCounters — pure projection (§5.1).
            statistics = recordStatisticsEvent(statistics, roundDateKey, 'roundCorrect');
            statisticsDirty = true;
          }
          break;
        default: {
          const neverEffect: never = effect;
          throw new Error(`Unhandled game effect kind: ${JSON.stringify(neverEffect)}`);
        }
      }
    }
    this.session = { ...this.session, game: transition.state, counters };
    if (statisticsDirty) {
      this.saveStatistics(statistics); // S8: write immediately after the counter change (F6)
    }
    this.view.renderHeader(this.session);
    if (this.session.statisticsVisible) {
      this.view.renderStatistics(this.session); // a write while the view is open updates it
    }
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
        if (!this.soundSourceFailureReported) {
          // REQ-072 AC4: when the sound source itself failed, its root-cause
          // message is already shown — individual tones are not blamed too.
          this.view.showMessage('noteUnavailable', failedNote);
        }
      }
      this.session = {
        ...this.session,
        playableNotes: this.computePlayableNotes(this.session.range),
      };
      this.pruneReference(this.session.playableNotes); // REQ-071 AC5: pruned select re-syncs below
      this.view.renderHeader(this.session); // pool ready → controls re-sync (REQ-071 AC3 options)
      if (this.session.startPending) {
        this.session = { ...this.session, startPending: false };
        if (this.session.playableNotes.length >= 2) {
          this.dispatch({
            kind: 'gameStarted',
            notePool: this.session.playableNotes,
            referenceNote: this.session.referenceNote,
          });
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
    this.pruneReference(this.session.playableNotes); // REQ-071 AC5: broken reference → none
    if (!this.soundSourceFailureReported) {
      // REQ-072 AC4: the sound-source failure already named the root cause.
      this.view.showMessage('noteUnavailable', note);
    }
    const game = this.session.game;
    if (game.phase !== 'idle' && notesEqual(game.targetNote, note)) {
      this.dispatch({ kind: 'gameEnded' });
      if (!this.soundSourceFailureReported) {
        this.view.showMessage('gameAbortedTargetUnavailable');
      }
    }
    this.view.renderHeader(this.session);
    this.view.renderKeyboard(this.session);
  }

  /**
   * Sound source failure (REQ-072 AC4, DD-15 pattern): the engine latches
   * per source and emits once, so this shows one German root-cause message
   * and from then on suppresses the per-note failure messages of the broken
   * source. The tones stay excluded from the pool via the regular machinery.
   */
  private handleSoundSourceError(): void {
    this.soundSourceFailureReported = true;
    this.view.showMessage('soundfontUnavailable');
  }
}
