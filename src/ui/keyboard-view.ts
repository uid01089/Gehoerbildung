import type { SessionState } from '../core/types';
import { formatNote, isBlackKey, type Note } from '../domain/music/note';
import { enumerateRange } from '../domain/music/pitch-range';
import { keyboardAriaLabel } from './texts';

/** Minimum width of a white key in px (NFR-004); larger ranges scroll instead. */
const MIN_WHITE_KEY_WIDTH_PX = 44;

/** Black keys are ~62 % of the neighbouring white key width (design.md §9.2). */
const BLACK_KEY_WIDTH_RATIO = 0.62;

/** Render contract of the keyboard partial view. */
export interface KeyboardViewContract {
  render(session: SessionState): void;
}

export interface KeyboardViewDependencies {
  readonly keyboardElement: HTMLOListElement;
  /** Late-bound handler; read at event time by the composition root (§3.3). */
  readonly handlers: { onKeyPress: (note: Note) => void; onKeyRelease: () => void };
}

/**
 * Renders the piano keyboard (design.md §9.2): white keys as equal flex
 * children (min 44 px, container `max(100%, whites × 44 px)`), black keys
 * absolutely positioned between their neighbouring white keys. The black/white
 * classification comes once from the domain (`isBlackKey`, design.md §4.1).
 * Rebuilds only when the structural signature (range, labels, availability,
 * halftones toggle) changes so an in-progress pointer gesture is never
 * destroyed.
 *
 * Disabled derivation (REQ-066 AC3, DD-4): a black key is deactivated purely
 * from the session state — `button.disabled = isBlackKey(note) &&
 * !session.halftonesIncluded` — rendered but dimmed via the `deactivated`
 * class, deliberately distinct from `unavailable` keys, which stay tappable so
 * a press can show the REQ-020 AC2 message. Deactivation wins over
 * `unavailable` (a disabled button cannot fire the message anyway; the note is
 * not playable in either case).
 *
 * Input semantics (REQ-013 AC2, REQ-042 Nutzerentscheid 2026-10-31): every
 * key contact fires exactly one press on pointerdown; the held pointer ids
 * are tracked so the release of the LAST contact fires `onKeyRelease`
 * (target replay during an open round). Contacts on deactivated keys
 * (REQ-066 AC3) are dropped before tracking — no reaction to pointer input.
 * Release detection uses window-level
 * `pointerup`/`pointercancel` listeners — robust when the pointer leaves the
 * key mid-gesture and without touching `touch-action: pan-x` panning.
 */
export class KeyboardView implements KeyboardViewContract {
  private readonly keyboardElement: HTMLOListElement;
  private readonly handlers: { onKeyPress: (note: Note) => void; onKeyRelease: () => void };
  private readonly noteByKey = new Map<string, Note>();
  private readonly heldPointerIds = new Set<number>();
  private signature = '';

  /** @param dependencies keyboard list element and the late-bound handlers */
  constructor(dependencies: KeyboardViewDependencies) {
    this.keyboardElement = dependencies.keyboardElement;
    this.handlers = dependencies.handlers;
    this.keyboardElement.setAttribute('aria-label', keyboardAriaLabel);
    this.keyboardElement.addEventListener('pointerdown', (event) => this.handlePointerDown(event));
    window.addEventListener('pointerup', (event) => this.handlePointerRelease(event));
    window.addEventListener('pointercancel', (event) => this.handlePointerRelease(event));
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
    // Deactivated black key (REQ-066 AC3): no reaction to pointer input at
    // all. The native disabled attribute blocks activation, but the
    // delegated pointerdown still arrives here — so the contact is dropped
    // BEFORE it is tracked (no press, no release effect, and no REQ-020
    // message whose cause would be untruthful).
    if (keyButton instanceof HTMLButtonElement && keyButton.disabled) {
      return;
    }
    const note = this.noteByKey.get(keyButton.dataset.note ?? '');
    if (!note) {
      return;
    }
    // Suppresses focus and compatibility mouse events; panning stays controlled
    // by `touch-action: pan-x` (no double-fire, no auto-repeat).
    event.preventDefault();
    // Track the contact so its release can fire the target replay (REQ-042);
    // unavailable keys are tracked too — the core decides by round state.
    this.heldPointerIds.add(event.pointerId);
    this.handlers.onKeyPress(note);
  }

  /**
   * Release of a tracked pointer contact (`pointerup`/`pointercancel` on
   * window — bubbles from any element, so the pointer may have moved off the
   * key). Untracked pointers (e.g. clicks on the controls) are ignored; only
   * when the LAST held contact ends does the target-replay release fire
   * (REQ-042, multi-touch chords stay one attempt per contact).
   */
  private handlePointerRelease(event: PointerEvent): void {
    if (!this.heldPointerIds.delete(event.pointerId)) {
      return;
    }
    if (this.heldPointerIds.size === 0) {
      this.handlers.onKeyRelease();
    }
  }

  private computeSignature(session: SessionState): string {
    return [
      formatNote(session.range.lowestNote),
      formatNote(session.range.highestNote),
      session.labelsVisible ? '1' : '0',
      session.halftonesIncluded ? '1' : '0', // REQ-066: rebuild on toggle even if playableNotes alone would not change
      session.playableNotes.map(formatNote).join(','),
    ].join('|');
  }

  private rebuild(session: SessionState): void {
    const notes = enumerateRange(session.range);
    const playableKeys = new Set(session.playableNotes.map(formatNote));
    const whiteCount = notes.filter((note) => !isBlackKey(note)).length;
    const whiteWidthPercent = whiteCount === 0 ? 100 : 100 / whiteCount;
    const blackWidthPercent = whiteWidthPercent * BLACK_KEY_WIDTH_RATIO;

    this.noteByKey.clear();
    this.keyboardElement.replaceChildren();
    const fragment = document.createDocumentFragment();
    let whitesPlaced = 0;
    for (const note of notes) {
      const isWhite = !isBlackKey(note);
      const key = document.createElement('li');
      key.className = `key ${isWhite ? 'white' : 'black'}`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'key-button';
      const noteKey = formatNote(note);
      button.dataset.note = noteKey;
      this.noteByKey.set(noteKey, note);
      if (isBlackKey(note) && !session.halftonesIncluded) {
        // Deselected black key (REQ-066 AC3): rendered but deactivated —
        // deliberately distinct from `unavailable` (still tappable → press
        // shows the REQ-020 AC2 message). Deactivation wins (DD-4): a
        // disabled button cannot fire the message anyway.
        button.disabled = true;
        key.classList.add('deactivated');
      } else if (!playableKeys.has(noteKey)) {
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
