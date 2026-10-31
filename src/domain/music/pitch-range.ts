import { midiNumber, noteFromMidiNumber, type Note } from './note';

/**
 * Inclusive pitch interval between two notes (REQ-012 AC1); boundary notes
 * belong to the range.
 */
export interface PitchRange {
  readonly lowestNote: Note;
  readonly highestNote: Note;
}

/** Validation result per REQ-031: reversed bounds or a single-tone range. */
export type RangeValidation =
  { outcome: 'valid' } | { outcome: 'invalid'; reason: 'lowerAboveUpper' | 'tooShort' };

/**
 * Validates a range per REQ-031: the lower bound must not lie above the upper
 * bound (AC1) and the range must span at least two tones (AC2 — REQ-044 needs
 * a follow-up target that differs from the current one). Availability is not
 * checked here: the selection lists only offer manifest tones (AA-1, DD-7).
 */
export function validateRange(range: PitchRange): RangeValidation {
  const lowest = midiNumber(range.lowestNote);
  const highest = midiNumber(range.highestNote);
  if (lowest > highest) {
    return { outcome: 'invalid', reason: 'lowerAboveUpper' };
  }
  if (highest - lowest < 1) {
    return { outcome: 'invalid', reason: 'tooShort' };
  }
  return { outcome: 'valid' };
}

/** Number of chromatic tones in the range, boundary notes included. */
export function countNotes(range: PitchRange): number {
  return midiNumber(range.highestNote) - midiNumber(range.lowestNote) + 1;
}

/** Enumerates all tones of the range ascending, black keys included. */
export function enumerateRange(range: PitchRange): readonly Note[] {
  const lowest = midiNumber(range.lowestNote);
  const highest = midiNumber(range.highestNote);
  const notes: Note[] = [];
  for (let midi = lowest; midi <= highest; midi += 1) {
    notes.push(noteFromMidiNumber(midi));
  }
  return notes;
}

/** Session default F3–F4 (REQ-035, A-12) — 13 tones. */
export const DEFAULT_RANGE: PitchRange = {
  lowestNote: { name: 'F', octave: 3 },
  highestNote: { name: 'F', octave: 4 },
};
