import type { SessionState } from '../core/types';
import { formatNote, type Note, type NoteName } from '../domain/music/note';
import { enumerateRange } from '../domain/music/pitch-range';
import { keyboardAriaLabel } from './texts';

/** Minimum width of a white key in px (NFR-004); larger ranges scroll instead. */
const MIN_WHITE_KEY_WIDTH_PX = 44;

/** Black keys are ~62 % of the neighbouring white key width (design.md §9.2). */
const BLACK_KEY_WIDTH_RATIO = 0.62;

const WHITE_NOTE_NAMES: ReadonlySet<NoteName> = new Set<NoteName>([
  'C',
  'D',
  'E',
  'F',
  'G',
  'A',
  'H',
]);

/** Render contract of the keyboard partial view. */
export interface KeyboardViewContract {
  render(session: SessionState): void;
}

export interface KeyboardViewDependencies {
  readonly keyboardElement: HTMLOListElement;
  /** Late-bound handler; read at event time by the composition root (§3.3). */
  readonly handlers: { onKeyPress: (note: Note) => void };
}

/**
 * Renders the piano keyboard (design.md §9.2): white keys as equal flex
 * children (min 44 px, container `max(100%, whites × 44 px)`), black keys
 * absolutely positioned between their neighbouring white keys. Rebuilds only
 * when the structural signature (range, labels, availability) changes so an
 * in-progress pointer gesture is never destroyed.
 */
export class KeyboardView implements KeyboardViewContract {
  private readonly keyboardElement: HTMLOListElement;
  private readonly handlers: { onKeyPress: (note: Note) => void };
  private readonly noteByKey = new Map<string, Note>();
  private signature = '';

  /** @param dependencies keyboard list element and the late-bound press handler */
  constructor(dependencies: KeyboardViewDependencies) {
    this.keyboardElement = dependencies.keyboardElement;
    this.handlers = dependencies.handlers;
    this.keyboardElement.setAttribute('aria-label', keyboardAriaLabel);
    this.keyboardElement.addEventListener('pointerdown', (event) => this.handlePointerDown(event));
  }

  render(session: SessionState): void {
    const nextSignature = this.computeSignature(session);
    if (nextSignature === this.signature) {
      return;
    }
    this.signature = nextSignature;
    this.rebuild(session);
  }

  private handlePointerDown(event: PointerEvent): void {
    // One press per contact: pointerdown only, no click listener (REQ-013 AC2).
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const keyButton = target.closest<HTMLElement>('[data-note]');
    if (!keyButton) {
      return;
    }
    const note = this.noteByKey.get(keyButton.dataset.note ?? '');
    if (!note) {
      return;
    }
    // Suppresses focus and compatibility mouse events; panning stays controlled
    // by `touch-action: pan-x` (no double-fire, no auto-repeat).
    event.preventDefault();
    this.handlers.onKeyPress(note);
  }

  private computeSignature(session: SessionState): string {
    return [
      formatNote(session.range.lowestNote),
      formatNote(session.range.highestNote),
      session.labelsVisible ? '1' : '0',
      session.playableNotes.map(formatNote).join(','),
    ].join('|');
  }

  private rebuild(session: SessionState): void {
    const notes = enumerateRange(session.range);
    const playableKeys = new Set(session.playableNotes.map(formatNote));
    const whiteCount = notes.filter((note) => WHITE_NOTE_NAMES.has(note.name)).length;
    const whiteWidthPercent = whiteCount === 0 ? 100 : 100 / whiteCount;
    const blackWidthPercent = whiteWidthPercent * BLACK_KEY_WIDTH_RATIO;

    this.noteByKey.clear();
    this.keyboardElement.replaceChildren();
    const fragment = document.createDocumentFragment();
    let whitesPlaced = 0;
    for (const note of notes) {
      const isWhite = WHITE_NOTE_NAMES.has(note.name);
      const key = document.createElement('li');
      key.className = `key ${isWhite ? 'white' : 'black'}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'key-button';
      const noteKey = formatNote(note);
      button.dataset.note = noteKey;
      this.noteByKey.set(noteKey, note);
      if (!playableKeys.has(noteKey)) {
        key.classList.add('unavailable'); // still tappable → press shows a message (REQ-020 AC2)
      }
      const label = document.createElement('span');
      label.className = 'key-label';
      label.textContent = note.name === 'C' ? `${note.name}${note.octave}` : note.name;
      button.appendChild(label);
      key.appendChild(button);
      if (isWhite) {
        whitesPlaced += 1;
      } else {
        // Boundary between the preceding white key (index whitesPlaced − 1) and
        // the next one; centered on that boundary (design.md §9.2).
        const boundaryPercent = whitesPlaced * whiteWidthPercent;
        key.style.left = `${boundaryPercent - blackWidthPercent / 2}%`;
        key.style.width = `${blackWidthPercent}%`;
      }
      fragment.appendChild(key);
    }
    this.keyboardElement.appendChild(fragment);
    this.keyboardElement.style.width = `max(100%, ${whiteCount * MIN_WHITE_KEY_WIDTH_PX}px)`;
    this.keyboardElement.classList.toggle('hide-labels', !session.labelsVisible);
  }
}
