import type { SessionState } from '../core/types';
import { formatNote, type Note } from '../domain/music/note';
import type { PitchRange } from '../domain/music/pitch-range';
import {
  SOUNDFONT_INSTRUMENTS,
  abortGameLabel,
  bundledSoundSourceOptionLabel,
  halftonesToggleLabel,
  labelsToggleLabel,
  lowerBoundAriaLabel,
  newGameLabel,
  noReferenceOptionLabel,
  rangeControlLabel,
  rangeSeparator,
  referenceControlLabel,
  referenceSelectAriaLabel,
  soundSourceControlLabel,
  soundSourceSelectAriaLabel,
  startGameLabel,
  statisticsToggleLabel,
  upperBoundAriaLabel,
} from './texts';

/** Render contract of the controls partial view (range, start/abort, toggles). */
export interface ControlsViewContract {
  render(session: SessionState): void;
}

export interface ControlsViewDependencies {
  readonly rangeLabelElement: HTMLElement;
  readonly lowerSelectElement: HTMLSelectElement;
  readonly separatorElement: HTMLElement;
  readonly upperSelectElement: HTMLSelectElement;
  readonly referenceLabelElement: HTMLElement;
  readonly referenceSelectElement: HTMLSelectElement;
  readonly soundSourceLabelElement: HTMLElement;
  readonly soundSourceSelectElement: HTMLSelectElement;
  readonly startButtonElement: HTMLButtonElement;
  readonly abortButtonElement: HTMLButtonElement;
  readonly statisticsToggleButtonElement: HTMLButtonElement;
  readonly labelsToggleElement: HTMLInputElement;
  readonly labelsToggleTextElement: HTMLElement;
  readonly halftonesToggleElement: HTMLInputElement;
  readonly halftonesToggleTextElement: HTMLElement;
  /** Selection options come from the note catalog (AA-1, REQ-030 AC3). */
  readonly availableNotes: readonly Note[];
  /** Late-bound handlers; read at event time by the composition root (§3.3). */
  readonly handlers: {
    onGameStart(): void;
    onGameAbort(): void;
    onRangeSelected(range: PitchRange): void;
    onReferenceSelected(note: Note | null): void;
    onSoundSourceSelected(sourceId: string | null): void;
    onLabelsToggled(): void;
    onHalftonesToggled(): void;
    onStatisticsToggled(): void;
  };
}

/**
 * Renders the control area (design.md §9.1): the two range selects (one option
 * per manifest tone), the reference-tone select (REQ-071 — "Kein Referenzton"
 * plus one option per manifest tone, options outside the current playable pool
 * disabled), the sound-source select (REQ-072 — "Eigene Töne" plus the curated
 * soundfont instruments), the halftones toggle (REQ-066 AC1 — black-key
 * inclusion, session-only), the start button (label derived from the game
 * state), the abort button (enabled iff a round is open or a start is pending,
 * REQ-064 AC2/D2/D4/D6), the statistics button (REQ-067 AC1, E11) and the
 * label-visibility toggle. After an invalid selection
 * `render` re-syncs both selects back to the still-active range (REQ-031 AC3),
 * the reference select back to the session reference (REQ-071 AC5 — pruned to
 * "Kein Referenzton" when it left the playable pool), the sound-source select
 * back to the session source and every toggle back to the session state
 * (REQ-063 pattern).
 */
export class ControlsView implements ControlsViewContract {
  private readonly lowerSelectElement: HTMLSelectElement;
  private readonly upperSelectElement: HTMLSelectElement;
  private readonly referenceSelectElement: HTMLSelectElement;
  private readonly soundSourceSelectElement: HTMLSelectElement;
  private readonly startButtonElement: HTMLButtonElement;
  private readonly abortButtonElement: HTMLButtonElement;
  private readonly statisticsToggleButtonElement: HTMLButtonElement;
  private readonly labelsToggleElement: HTMLInputElement;
  private readonly halftonesToggleElement: HTMLInputElement;
  private readonly handlers: ControlsViewDependencies['handlers'];
  private readonly noteByValue = new Map<string, Note>();

  /** @param dependencies control elements, catalog notes and late-bound handlers */
  constructor(dependencies: ControlsViewDependencies) {
    this.lowerSelectElement = dependencies.lowerSelectElement;
    this.upperSelectElement = dependencies.upperSelectElement;
    this.referenceSelectElement = dependencies.referenceSelectElement;
    this.soundSourceSelectElement = dependencies.soundSourceSelectElement;
    this.startButtonElement = dependencies.startButtonElement;
    this.abortButtonElement = dependencies.abortButtonElement;
    this.statisticsToggleButtonElement = dependencies.statisticsToggleButtonElement;
    this.labelsToggleElement = dependencies.labelsToggleElement;
    this.halftonesToggleElement = dependencies.halftonesToggleElement;
    this.handlers = dependencies.handlers;
    dependencies.rangeLabelElement.textContent = rangeControlLabel;
    dependencies.separatorElement.textContent = rangeSeparator;
    dependencies.referenceLabelElement.textContent = referenceControlLabel;
    dependencies.soundSourceLabelElement.textContent = soundSourceControlLabel;
    dependencies.soundSourceSelectElement.setAttribute('aria-label', soundSourceSelectAriaLabel);
    dependencies.labelsToggleTextElement.textContent = labelsToggleLabel;
    dependencies.halftonesToggleTextElement.textContent = halftonesToggleLabel;
    this.abortButtonElement.textContent = abortGameLabel;
    this.statisticsToggleButtonElement.textContent = statisticsToggleLabel;
    this.lowerSelectElement.setAttribute('aria-label', lowerBoundAriaLabel);
    this.upperSelectElement.setAttribute('aria-label', upperBoundAriaLabel);
    this.referenceSelectElement.setAttribute('aria-label', referenceSelectAriaLabel);
    const noReferenceOption = document.createElement('option');
    noReferenceOption.value = ''; // empty value = no reference tone (REQ-071 default, H2)
    noReferenceOption.textContent = noReferenceOptionLabel;
    this.referenceSelectElement.appendChild(noReferenceOption);
    // REQ-072 AC1: bundled tones ("Eigene Töne", empty value) plus the curated
    // soundfont instruments — options built once (DOM stability).
    const bundledOption = document.createElement('option');
    bundledOption.value = ''; // empty value = bundled catalog tones (REQ-072 default)
    bundledOption.textContent = bundledSoundSourceOptionLabel;
    this.soundSourceSelectElement.appendChild(bundledOption);
    for (const instrument of SOUNDFONT_INSTRUMENTS) {
      const instrumentOption = document.createElement('option');
      instrumentOption.value = instrument.id;
      instrumentOption.textContent = instrument.label;
      this.soundSourceSelectElement.appendChild(instrumentOption);
    }
    for (const note of dependencies.availableNotes) {
      const value = formatNote(note);
      this.noteByValue.set(value, note);
      const lowerOption = document.createElement('option');
      lowerOption.value = value;
      lowerOption.textContent = value;
      this.lowerSelectElement.appendChild(lowerOption);
      this.upperSelectElement.appendChild(lowerOption.cloneNode(true));
      this.referenceSelectElement.appendChild(lowerOption.cloneNode(true));
    }
    this.lowerSelectElement.addEventListener('change', () => this.emitRangeSelection());
    this.upperSelectElement.addEventListener('change', () => this.emitRangeSelection());
    this.referenceSelectElement.addEventListener('change', () => this.emitReferenceSelection());
    this.soundSourceSelectElement.addEventListener('change', () => this.emitSoundSourceSelection());
    this.startButtonElement.addEventListener('click', () => {
      this.handlers.onGameStart();
    });
    this.abortButtonElement.addEventListener('click', () => {
      this.handlers.onGameAbort();
    });
    this.statisticsToggleButtonElement.addEventListener('click', () => {
      this.handlers.onStatisticsToggled();
    });
    this.labelsToggleElement.addEventListener('change', () => {
      this.handlers.onLabelsToggled();
    });
    this.halftonesToggleElement.addEventListener('change', () => {
      this.handlers.onHalftonesToggled();
    });
  }

  render(session: SessionState): void {
    const lowestValue = formatNote(session.range.lowestNote);
    const highestValue = formatNote(session.range.highestNote);
    if (this.lowerSelectElement.value !== lowestValue) {
      this.lowerSelectElement.value = lowestValue;
    }
    if (this.upperSelectElement.value !== highestValue) {
      this.upperSelectElement.value = highestValue;
    }
    // REQ-071 (AC3/AC5): the selected reference re-syncs to the session state
    // (pruned to none when it left the playable pool); options outside the
    // current playable pool are disabled — dargestellt, aber nicht wählbar
    // (REQ-066 AC3 pattern), DOM-stable (options built once).
    const referenceValue = session.referenceNote === null ? '' : formatNote(session.referenceNote);
    if (this.referenceSelectElement.value !== referenceValue) {
      this.referenceSelectElement.value = referenceValue;
    }
    const playableKeys = new Set(session.playableNotes.map(formatNote));
    for (const option of this.referenceSelectElement.options) {
      option.disabled = option.value !== '' && !playableKeys.has(option.value);
    }
    this.startButtonElement.textContent =
      session.game.phase === 'idle' ? startGameLabel : newGameLabel;
    // Enabled iff a round is open OR a start is pending (REQ-064 AC2, D2/D4/D6);
    // disabled in free play — re-synced on every renderHeader (DD-4).
    this.abortButtonElement.disabled = session.game.phase === 'idle' && !session.startPending;
    this.labelsToggleElement.checked = session.labelsVisible;
    this.halftonesToggleElement.checked = session.halftonesIncluded; // REQ-063 pattern
    // REQ-072 AC2: the sound source re-syncs to the session state (REQ-063
    // pattern) — after a rejected/identical selection the select snaps back.
    const soundSourceValue = session.soundSourceId ?? '';
    if (this.soundSourceSelectElement.value !== soundSourceValue) {
      this.soundSourceSelectElement.value = soundSourceValue;
    }
  }

  private emitRangeSelection(): void {
    const lowestNote = this.noteByValue.get(this.lowerSelectElement.value);
    const highestNote = this.noteByValue.get(this.upperSelectElement.value);
    if (!lowestNote || !highestNote) {
      return; // options not populated yet
    }
    this.handlers.onRangeSelected({ lowestNote, highestNote });
  }

  private emitReferenceSelection(): void {
    const value = this.referenceSelectElement.value;
    const note = value === '' ? null : (this.noteByValue.get(value) ?? null);
    this.handlers.onReferenceSelected(note);
  }

  /** REQ-072 AC2: empty value = bundled tones, otherwise the instrument id. */
  private emitSoundSourceSelection(): void {
    const value = this.soundSourceSelectElement.value;
    this.handlers.onSoundSourceSelected(value === '' ? null : value);
  }
}
