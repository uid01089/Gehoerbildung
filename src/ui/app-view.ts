import type { AppView as AppViewContract, MessageKey, SessionState } from '../core/types';
import type { Note } from '../domain/music/note';
import type { PitchRange } from '../domain/music/pitch-range';
import { ControlsView, type ControlsViewDependencies } from './controls-view';
import { KeyboardView, type KeyboardViewDependencies } from './keyboard-view';
import { StatusView, type StatusViewDependencies } from './status-view';
import { appTitle } from './texts';

/**
 * Handlers the views invoke; the composition root binds them to the AppCore
 * AFTER the core exists (design.md §3.3 order: views → core). Handlers are
 * late-bound — views read the properties at event time, so reassigning them
 * on this object redirects every listener.
 */
export interface AppViewHandlers {
  onKeyPress(note: Note): void;
  onKeyRelease(): void;
  onGameStart(): void;
  onGameAbort(): void;
  onRangeSelected(range: PitchRange): void;
  onLabelsToggled(): void;
  onHalftonesToggled(): void;
}

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (element === null) {
    throw new Error(`App bootstrap failed: element #${id} is missing in index.html`);
  }
  return element as T;
}

/**
 * AppView implementation of the {@link AppViewContract}: fills the static
 * skeleton from index.html with texts and wires the three partial-view classes.
 * Rendering is a pure projection of the session state; the view owns no domain
 * state (design.md §9).
 */
export class AppView implements AppViewContract {
  private readonly keyboardView: KeyboardView;
  private readonly statusView: StatusView;
  private readonly controlsView: ControlsView;

  /**
   * @param handlers late-bound UI handlers, redirected to the core by main.ts
   * @param availableNotes catalog notes for the range selection options (AA-1)
   */
  constructor(handlers: AppViewHandlers, availableNotes: readonly Note[]) {
    const titleElement = requireElement<HTMLElement>('header').querySelector('h1');
    if (!(titleElement instanceof HTMLHeadingElement)) {
      throw new Error('App bootstrap failed: <h1> is missing inside #header');
    }
    titleElement.textContent = appTitle;

    const keyboardDependencies: KeyboardViewDependencies = {
      keyboardElement: requireElement<HTMLOListElement>('keyboard'),
      handlers,
    };
    this.keyboardView = new KeyboardView(keyboardDependencies);
    const statusDependencies: StatusViewDependencies = {
      correctCounterLabelElement: requireElement<HTMLElement>('correct-counter-label'),
      correctCounterElement: requireElement<HTMLOutputElement>('correct-counter'),
      totalCounterLabelElement: requireElement<HTMLElement>('total-counter-label'),
      totalCounterElement: requireElement<HTMLOutputElement>('total-counter'),
      accuracyLabelElement: requireElement<HTMLElement>('accuracy-label'),
      accuracyElement: requireElement<HTMLOutputElement>('accuracy'),
      feedbackElement: requireElement<HTMLElement>('feedback'),
      messagesElement: requireElement<HTMLElement>('messages'),
    };
    this.statusView = new StatusView(statusDependencies);
    const controlsDependencies: ControlsViewDependencies = {
      rangeLabelElement: requireElement<HTMLElement>('range-label'),
      lowerSelectElement: requireElement<HTMLSelectElement>('range-lower-select'),
      separatorElement: requireElement<HTMLElement>('range-separator'),
      upperSelectElement: requireElement<HTMLSelectElement>('range-upper-select'),
      startButtonElement: requireElement<HTMLButtonElement>('game-start'),
      abortButtonElement: requireElement<HTMLButtonElement>('game-abort'),
      labelsToggleElement: requireElement<HTMLInputElement>('labels-toggle'),
      labelsToggleTextElement: requireElement<HTMLElement>('labels-toggle-text'),
      halftonesToggleElement: requireElement<HTMLInputElement>('halftones-toggle'),
      halftonesToggleTextElement: requireElement<HTMLElement>('halftones-toggle-text'),
      availableNotes,
      handlers,
    };
    this.controlsView = new ControlsView(controlsDependencies);
  }

  renderHeader(session: SessionState): void {
    this.statusView.render(session);
    this.controlsView.render(session);
  }

  renderKeyboard(session: SessionState): void {
    this.keyboardView.render(session);
  }

  showMessage(key: MessageKey, note?: Note): void {
    this.statusView.showMessage(key, note);
  }
}
