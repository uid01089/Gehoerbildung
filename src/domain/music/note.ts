/**
 * German note names using sharp spellings only (design.md §4.1, A-3/AA-1).
 * These are domain data values, not code language: `H` denotes B natural and
 * `Cis`/`Dis`/`Fis`/`Gis`/`Ais` denote the black keys.
 */
export type NoteName =
  'C' | 'Cis' | 'D' | 'Dis' | 'E' | 'F' | 'Fis' | 'G' | 'Gis' | 'A' | 'Ais' | 'H';

/** All note names in ascending semitone order, starting at C. */
export const ALL_NOTE_NAMES: readonly NoteName[] = [
  'C',
  'Cis',
  'D',
  'Dis',
  'E',
  'F',
  'Fis',
  'G',
  'Gis',
  'A',
  'Ais',
  'H',
];

const SEMITONE_INDEX_BY_NOTE_NAME: Readonly<Record<NoteName, number>> = {
  C: 0,
  Cis: 1,
  D: 2,
  Dis: 3,
  E: 4,
  F: 5,
  Fis: 6,
  G: 7,
  Gis: 8,
  A: 9,
  Ais: 10,
  H: 11,
};

/**
 * The black-key note names (design.md §4.1, A-3/AA-1): the sharp spellings
 * Cis/Dis/Fis/Gis/Ais sit on the black keys of the piano layout (REQ-066).
 */
export const BLACK_NOTE_NAMES: ReadonlySet<NoteName> = new Set<NoteName>([
  'Cis',
  'Dis',
  'Fis',
  'Gis',
  'Ais',
]);

/** A single chromatic tone: German name plus scientific pitch octave (C4 = middle C). */
export interface Note {
  readonly name: NoteName;
  readonly octave: number;
}

/**
 * Computes the MIDI number of a note (C4 = 60, F3 = 53, H4 = 71). Derived on
 * demand and never stored, so a note keeps a single source of truth.
 */
export function midiNumber(note: Note): number {
  return (note.octave + 1) * 12 + SEMITONE_INDEX_BY_NOTE_NAME[note.name];
}

/** Rebuilds a note from a MIDI number (inverse of {@link midiNumber}). */
export function noteFromMidiNumber(midi: number): Note {
  return { name: ALL_NOTE_NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1 };
}

/** Orders two notes ascending by pitch. */
export function compareNotes(a: Note, b: Note): number {
  return midiNumber(a) - midiNumber(b);
}

/**
 * Whether the note sits on a black key (REQ-066). Single owner of the
 * black-key classification (design.md §4.1, A-3/AA-1) — used by the core's
 * playable-pool filter and by the keyboard view (white = `!isBlackKey`).
 */
export function isBlackKey(note: Note): boolean {
  return BLACK_NOTE_NAMES.has(note.name);
}

/** Pitch equality; enharmonic double spellings never co-exist in this domain. */
export function notesEqual(a: Note, b: Note): boolean {
  return midiNumber(a) === midiNumber(b);
}

/**
 * Canonical string form of a note (e.g. `Fis3`). Used as DOM key and, in the
 * note catalog, as the MP3 file name stem (REQ-021).
 */
export function formatNote(note: Note): string {
  return `${note.name}${note.octave}`;
}
