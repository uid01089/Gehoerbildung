import type { Feedback, MessageKey, SessionState } from '../core/types';
import type { Note } from '../domain/music/note';
import { accuracyPercentage } from '../domain/counters/counters';
import {
  accuracyLabel,
  accuracyNeutral,
  correctCounterLabel,
  FEEDBACK_TEXT,
  messageText,
  totalCounterLabel,
} from './texts';

/** Render contract of the status partial view (counters, feedback, messages). */
export interface StatusViewContract {
  render(session: SessionState): void;
  showMessage(key: MessageKey, note?: Note): void;
}

export interface StatusViewDependencies {
  readonly correctCounterLabelElement: HTMLElement;
  readonly correctCounterElement: HTMLOutputElement;
  readonly totalCounterLabelElement: HTMLElement;
  readonly totalCounterElement: HTMLOutputElement;
  readonly accuracyLabelElement: HTMLElement;
  readonly accuracyElement: HTMLOutputElement;
  readonly feedbackElement: HTMLElement;
  readonly messagesElement: HTMLElement;
}

/**
 * Renders counters, accuracy (with neutral element) and the visual feedback
 * line (REQ-043 AC3, REQ-052/053), plus the message area (NFR-007).
 */
export class StatusView implements StatusViewContract {
  private readonly correctCounterElement: HTMLOutputElement;
  private readonly totalCounterElement: HTMLOutputElement;
  private readonly accuracyElement: HTMLOutputElement;
  private readonly feedbackElement: HTMLElement;
  private readonly messagesElement: HTMLElement;

  /** @param dependencies header elements; label texts are filled once here */
  constructor(dependencies: StatusViewDependencies) {
    this.correctCounterElement = dependencies.correctCounterElement;
    this.totalCounterElement = dependencies.totalCounterElement;
    this.accuracyElement = dependencies.accuracyElement;
    this.feedbackElement = dependencies.feedbackElement;
    this.messagesElement = dependencies.messagesElement;
    dependencies.correctCounterLabelElement.textContent = correctCounterLabel;
    dependencies.totalCounterLabelElement.textContent = totalCounterLabel;
    dependencies.accuracyLabelElement.textContent = accuracyLabel;
  }

  render(session: SessionState): void {
    this.correctCounterElement.textContent = String(session.counters.correct);
    this.totalCounterElement.textContent = String(session.counters.total);
    const accuracy = accuracyPercentage(session.counters);
    this.accuracyElement.textContent = accuracy === null ? accuracyNeutral : `${accuracy} %`;
    const feedback: Feedback = session.game.phase === 'idle' ? 'none' : session.game.feedback;
    this.feedbackElement.textContent = FEEDBACK_TEXT[feedback];
    this.feedbackElement.classList.toggle('positive', feedback === 'correct');
    this.feedbackElement.classList.toggle('negative', feedback === 'missed');
  }

  showMessage(key: MessageKey, note?: Note): void {
    // One message at a time; it stays until the next one (no timer, NFR-007).
    this.messagesElement.textContent = messageText(key, note);
  }
}
