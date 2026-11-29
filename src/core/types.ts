import type { CounterState } from '../domain/counters/counters';
import type { Feedback, GameState } from '../domain/game/game-machine';
import type { Note, NoteName } from '../domain/music/note';
import type { PitchRange } from '../domain/music/pitch-range';
import type { StatisticsData } from '../domain/statistics/statistics';

export type { CounterState, Feedback, GameState, Note, NoteName, PitchRange, StatisticsData };

/**
 * User-facing message categories (NFR-007). The core only names the key; the
 * German wording lives centrally in `ui/texts.ts` (REQ-060).
 */
export type MessageKey =
  | 'rangeReversed'
  | 'rangeTooShort'
  | 'noteUnavailable'
  | 'gameAbortedTargetUnavailable'
  | 'tooFewPlayableNotes'
  | 'statisticsSaveFailed' // REQ-069 AC4 — storage read/write error (DD-15, max. 1x/session)
  | 'soundfontUnavailable'; // REQ-072 — soundfont source not loadable (per source switch)

/** Result of preparing a range: notes whose load/decode failed (REQ-020 AC2). */
export interface RangePreparation {
  readonly range: PitchRange;
  readonly failedNotes: readonly Note[];
}

/**
 * Buffer acquisition boundary behind the engine (REQ-072): the engine owns
 * playback, scheduling and caching; a loader only knows how to obtain one
 * tone's PCM data. The `AudioContext` is passed per call — the engine owns
 * the context lifecycle (iOS unlock dance, design.md §6.4) and a decoded
 * `AudioBuffer` stays usable across replaced contexts.
 */
export interface NoteBufferLoader {
  loadBuffer(note: Note, context: AudioContext): Promise<AudioBuffer>;
}

/**
 * Playback boundary (design.md §6). `playNotes` is a single order that
 * interrupts any running playback immediately (Ablöse, REQ-022) and plays the
 * notes as an ordered slot sequence (REQ-042, DD-5). `prepareRange` resolves
 * (never rejects) and reports per-note failures via `failedNotes` (full mode)
 * or `onNoteError` (lazy mode).
 */
export interface AudioEngine {
  /** Pre-decodes the range and reports broken notes. */
  prepareRange(range: PitchRange): Promise<RangePreparation>;
  /** Starts one ordered playback order, interrupting the running one. */
  playNotes(notes: readonly Note[]): void;
  /** Stops the running playback without a follow-up order. */
  stopPlayback(): void;
  /** Resumes the AudioContext; must be called synchronously inside a user gesture. */
  unlock(): void;
  /** Registers a handler for per-note load/decode failures. */
  onNoteError(handler: (note: Note) => void): void;
  /**
   * Switches the tone source at runtime (REQ-072): `null` returns to the
   * bundled catalog tones, a non-empty id selects a soundfont instrument.
   * Discards all cached buffers and failure markers; running playback is
   * stopped by the core before this call.
   */
  setSoundSource(sourceId: string | null): void;
  /** Registers a handler for source-level load failures (REQ-072 AC4). */
  onSoundSourceError(handler: () => void): void;
}

/** Build-time manifest of bundled tones (design.md §4.3, DD-9). */
export interface NoteManifest {
  readonly notes: readonly Note[];
}

/** Access to the bundled tone data: available notes and their file paths. */
export interface NoteCatalog {
  availableNotes(): readonly Note[];
  filePath(note: Note): string;
}

/**
 * Injected time source (AA-8/DD-13): the local day boundary of the statistics
 * must be deterministic in tests, exactly like the randomness (AA-4).
 */
export type Clock = () => Date;

/** Result of a statistics persistence operation (DD-15 — no throws). */
export type StatisticsSaveResult = { readonly kind: 'ok' } | { readonly kind: 'error' };

/** Result of loading the statistics history (DD-12 — errors degrade to empty). */
export type StatisticsLoadResult =
  { readonly kind: 'ok'; readonly data: StatisticsData } | { readonly kind: 'error' };

/**
 * Persistence boundary for the statistics history (REQ-069, E10). The app
 * core knows only this contract; `infrastructure/statistics-storage.ts`
 * implements it over localStorage and is the ONLY localStorage knower.
 */
export interface StatisticsStore {
  load(): StatisticsLoadResult;
  save(data: StatisticsData): StatisticsSaveResult;
  clear(): StatisticsSaveResult; // REQ-070: permanently empty the history
}

/**
 * Full session state; each field has exactly one owner (design.md §7.1).
 * Rebuilt immutably per event; derived display values are never stored.
 */
export interface SessionState {
  readonly range: PitchRange;
  readonly game: GameState;
  readonly counters: CounterState;
  readonly playableNotes: readonly Note[];
  readonly labelsVisible: boolean;
  /** Halftones (black keys) included (REQ-066); default true, not persisted (REQ-056). */
  readonly halftonesIncluded: boolean;
  /**
   * Reference tone (REQ-071, H2): sounded before every target playback (round
   * start and the release replay, REQ-042 AC2); `null` = no reference tone —
   * the default, session-only (REQ-056), never persisted.
   */
  readonly referenceNote: Note | null;
  /**
   * Sound source (REQ-072): `null` = bundled catalog tones (the default,
   * session-only per REQ-056); otherwise the soundfont instrument id.
   */
  readonly soundSourceId: string | null;
  readonly startPending: boolean;
  /**
   * Statistics view instead of the main view (REQ-067, E11); default false.
   * Pure core display state — never a machine state (flow S9).
   */
  readonly statisticsVisible: boolean;
  /**
   * Inline delete confirmation of the statistics view is open (REQ-070 AC1,
   * DD-14); default false — a pure render derivation, like `startPending`.
   */
  readonly statisticsClearPending: boolean;
  /** Cumulative statistics day values loaded from the store (REQ-069). */
  readonly statistics: StatisticsData;
}

/** Render boundary: the view derives everything from the session state (DD-4). */
export interface AppView {
  /** Renders counters, quote, feedback and the start-button label. */
  renderHeader(session: SessionState): void;
  /** Renders the keyboard; called only on structural changes (DOM stability). */
  renderKeyboard(session: SessionState): void;
  /** Renders the statistics view visibility, chart and confirm mode (REQ-067/068/070). */
  renderStatistics(session: SessionState): void;
  /** Shows one German message; it stays until the next message (NFR-007). */
  showMessage(key: MessageKey, note?: Note): void;
}

/** Application core boundary used by the UI (design.md §7.2). */
export interface AppCore {
  /** Flow S5: initial session with the default range (REQ-035). */
  startSession(): void;
  /** Flow S2: start button — also restarts a running game (REQ-047 AC2/AC3). */
  onGameStart(): void;
  /** Flows S1/S3: every key press, in free play and during a round (DD-3). */
  onKeyPress(note: Note): void;
  /**
   * Release of the last held key contact (REQ-042/REQ-065, Nutzerentscheid
   * 2026-10-31): replays the target note during an open round; stops the
   * sounding pressed tone in free play (stopPlayback effect, D10).
   */
  onKeyRelease(): void;
  /**
   * Abort button (REQ-064, flows S6): ends the running game and returns to
   * free play — counters stay, no automatic new round, no confirmation
   * dialog (D3); discards a pending start (startPending, D4/D6) and stops
   * the running playback directly (D5, DD-10). No-op when no round is open
   * and nothing is pending.
   */
  onGameAbort(): void;
  /** Flow S4: range selection with validation and game restart (REQ-031/032). */
  onRangeSelected(range: PitchRange): void;
  /** Label visibility toggle; display-only, not persisted (REQ-063). */
  onLabelsToggled(): void;
  /**
   * Halftones toggle (REQ-066, flow S7; flip pattern like onLabelsToggled):
   * recomputes the playable pool through the central filter (range ∩
   * available ∩ not-broken ∩ halftones inclusion) and rebuilds the keyboard —
   * black keys stay rendered but become disabled. A running game ends and a
   * NEW game starts automatically with the filtered pool (counters reset via
   * the gameStarted transition, REQ-032 AC2/A-11); running playback stops; a
   * pending preparation completion recomputes through the same filter. With
   * fewer than two playable notes the start guard shows a message instead and
   * counters stay (AC5); in idle nothing starts (AC4). The default state is
   * included and session-only (REQ-056); the control follows the REQ-063
   * pattern (AC1) and deactivation stays distinct from load-failure
   * unavailability (AC2/AC3).
   */
  onHalftonesToggled(): void;
  /**
   * Reference tone selection (REQ-071, flow S11; H1–H3): stores the note
   * sounded before every target playback (`null` = none, the default). A
   * display-free session field — NO game restart, no counter change, no
   * playback stop; it takes effect on the NEXT target order. The core only
   * accepts notes of the current playable pool (defensive; the view already
   * disables options outside it) and resets to `null` whenever the reference
   * loses playability (range change, halftones toggle, broken note — H3).
   */
  onReferenceSelected(note: Note | null): void;
  /**
   * Sound source selection (REQ-072, flow S12): switches between the bundled
   * catalog tones (`null`, the default) and a soundfont instrument. Mirrors
   * the onRangeSelected flow minus validation: an open round ends (round
   * interim = free play, DD-6) and a NEW game auto-starts after the fresh
   * preparation with the recomputed pool; previously broken notes are
   * rehabilitated (the failure markers belong to the old source). No unlock —
   * a select change is no audio gesture and never plays.
   */
  onSoundSourceSelected(sourceId: string | null): void;
  /**
   * Statistics button (REQ-067, flow S9, E11): shows the statistics view
   * instead of the main view. Never a machine event — game state, counters,
   * startPending and playback stay untouched (session invariance, AC2).
   */
  onStatisticsToggled(): void;
  /** Back button of the statistics view (REQ-067 AC1): returns to the main view. */
  onStatisticsBack(): void;
  /** Delete button (REQ-070 AC1): opens the inline confirmation (DD-14). */
  onStatisticsClearRequested(): void;
  /** Confirmed delete (REQ-070 AC2/AC3): permanently clears the store, then empty view. */
  onStatisticsClearConfirmed(): void;
  /** Cancelled delete (REQ-070 AC1): closes the confirmation without clearing. */
  onStatisticsClearCancelled(): void;
}
