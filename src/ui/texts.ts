import type { Feedback, MessageKey } from '../core/types';
import { formatNote, type Note } from '../domain/music/note';

/**
 * Central German UI strings (REQ-060, NFR-007). Code identifiers are English;
 * this file is the ONLY place that carries user-facing wording (design.md §9).
 */

export const appTitle = 'Gehörbildung';
export const keyboardAriaLabel = 'Klaviatur';
export const lowerBoundAriaLabel = 'Untergrenze des Tonumfangs';
export const upperBoundAriaLabel = 'Obergrenze des Tonumfangs';

export const correctCounterLabel = 'Richtig erkannt:';
export const totalCounterLabel = 'Insgesamt:';
export const accuracyLabel = 'Quote:';
export const accuracyNeutral = '—';

export const startGameLabel = 'Spiel starten';
export const newGameLabel = 'Neues Spiel';
export const abortGameLabel = 'Spiel abbrechen';
export const rangeControlLabel = 'Tonumfang';
export const rangeSeparator = '–';
export const referenceControlLabel = 'Referenzton';
export const referenceSelectAriaLabel = 'Referenzton aus dem Tonumfang';
export const noReferenceOptionLabel = 'Kein Referenzton';
export const soundSourceControlLabel = 'Klang';
export const soundSourceSelectAriaLabel = 'Klangquelle wählen';
export const bundledSoundSourceOptionLabel = 'Eigene Töne';
export const labelsToggleLabel = 'Notennamen zeigen';
export const halftonesToggleLabel = 'Halbe Noten (schwarze Tasten) einbeziehen';
export const statisticsToggleLabel = 'Statistik';
export const statisticsTitle = 'Statistik';
export const statisticsBackLabel = 'Zurück';
export const statisticsClearLabel = 'Statistik-Daten löschen';
export const statisticsClearConfirmLabel = 'Löschen bestätigen';
export const statisticsClearCancelLabel = 'Abbrechen';
export const statisticsChartAriaLabel = 'Fortschritt der Gehörbildung';
export const statisticsCorrectBarLabel = 'richtig erkannt';
export const statisticsTotalBarLabel = 'insgesamt';
export const statisticsWeekShortLabel = 'KW';
export const statisticsWeekAriaLabel = 'Kalenderwoche';
export const statisticsEmptyText =
  'Noch keine Statistik vorhanden – spiele ein paar Runden, um deinen Fortschritt zu sehen.';

/**
 * Curated soundfont instruments offered as sound sources (REQ-072 AC1,
 * Nutzerwunsch 2026-11-29): ids of the `MusyngKite` collection of the
 * `gleitz/midi-js-soundfonts` CDN with German labels.
 */
export interface SoundfontInstrumentOption {
  readonly id: string;
  readonly label: string;
}

export const SOUNDFONT_INSTRUMENTS: readonly SoundfontInstrumentOption[] = [
  { id: 'acoustic_grand_piano', label: 'Klavier' },
  { id: 'acoustic_guitar_nylon', label: 'Konzertgitarre' },
  { id: 'flute', label: 'Querflöte' },
  { id: 'marimba', label: 'Marimba' },
  { id: 'music_box', label: 'Spieluhr' },
  { id: 'trombone', label: 'Posaune' },
  { id: 'vibraphone', label: 'Vibraphon' },
];

/** Feedback is a state attribute (DD-4); `none` renders as empty text. */
export const FEEDBACK_TEXT: Readonly<Record<Feedback, string>> = {
  none: '',
  correct: 'Getroffen!',
  missed: 'Verfehlt – noch einmal versuchen',
};

const MESSAGE_FORMATTERS: Readonly<Record<MessageKey, (note?: Note) => string>> = {
  rangeReversed: () =>
    'Tonumfang: Die untere Note liegt über der oberen – bitte Unter- und Obergrenze tauschen.',
  rangeTooShort: () => 'Tonumfang: Es müssen mindestens zwei verschiedene Töne gewählt werden.',
  noteUnavailable: (note) =>
    note
      ? `Der Ton ${formatNote(note)} kann nicht abgespielt werden (Datei fehlt oder ist beschädigt).`
      : 'Dieser Ton kann nicht abgespielt werden (Datei fehlt oder ist beschädigt).',
  gameAbortedTargetUnavailable: () =>
    'Das Spiel wurde abgebrochen: Der Zielton kann nicht abgespielt werden.',
  tooFewPlayableNotes: () =>
    'Im gewählten Tonumfang sind weniger als zwei Töne abspielbar – das Spiel kann nicht gestartet werden.',
  statisticsSaveFailed: () =>
    'Die Statistik-Daten konnten nicht gespeichert oder gelesen werden – das Spiel läuft unverändert weiter.',
  soundfontUnavailable: () =>
    'Die Soundfont-Klangquelle konnte nicht geladen werden (Netzwerkfehler oder Quelle nicht erreichbar).',
};

/** Resolves one message key to its German wording, naming the cause (NFR-007). */
export function messageText(key: MessageKey, note?: Note): string {
  return MESSAGE_FORMATTERS[key](note);
}
