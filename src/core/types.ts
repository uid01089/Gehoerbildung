import type { CounterState } from '../domain/counters/counters';
import type { Feedback, GameState } from '../domain/game/game-machine';
import type { Note, NoteName } from '../domain/music/note';
import type { PitchRange } from '../domain/music/pitch-range';

export type { CounterState, Feedback, GameState, Note, NoteName, PitchRange };

/**
 * User-facing message categories (NFR-007). The core only names the key; the
 * German wording lives centrally in `ui/texts.ts` (REQ-060).
 */
export type MessageKey =
  | 'rangeReversed'
  | 'rangeTooShort'
  | 'noteUnavailable'
  | 'gameAbortedTargetUnavailable'
  | 'tooFewPlayableNotes';

/** Result of preparing a range: notes whose load/decode failed (REQ-020 AC2). */
export interface RangePreparation {
  readonly range: PitchRange;
  readonly failedNotes: readonly Note[];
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
 * Full session state; each field has exactly one owner (design.md §7.1).
 * Rebuilt immutably per event; derived display values are never stored.
 */
export interface SessionState {
  readonly range: PitchRange;
  readonly game: GameState;
  readonly counters: CounterState;
  readonly playableNotes: readonly Note[];
  readonly labelsVisible: boolean;
  readonly startPending: boolean;
}

/** Render boundary: the view derives everything from the session state (DD-4). */
export interface AppView {
  /** Renders counters, quote, feedback and the start-button label. */
  renderHeader(session: SessionState): void;
  /** Renders the keyboard; called only on structural changes (DOM stability). */
  renderKeyboard(session: SessionState): void;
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
}
