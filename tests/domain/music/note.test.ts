import { describe, expect, it } from 'vitest';
import {
  ALL_NOTE_NAMES,
  compareNotes,
  formatNote,
  midiNumber,
  noteFromMidiNumber,
  notesEqual,
  type Note,
} from '../../../src/domain/music/note';

describe('midiNumber', () => {
  it('maps middle C to MIDI 60 (scientific pitch notation, OF-1)', () => {
    expect(midiNumber({ name: 'C', octave: 4 })).toBe(60);
  });

  it('maps the documented examples F3 = 53 and H4 = 71', () => {
    expect(midiNumber({ name: 'F', octave: 3 })).toBe(53);
    expect(midiNumber({ name: 'H', octave: 4 })).toBe(71);
  });

  it('maps sharp names onto their semitone offsets (Cis4 = 61, Ais3 = 58)', () => {
    expect(midiNumber({ name: 'Cis', octave: 4 })).toBe(61);
    expect(midiNumber({ name: 'Ais', octave: 3 })).toBe(58);
  });

  it('yields twelve distinct semitones across the octave C4..H4', () => {
    const midis = ALL_NOTE_NAMES.map((name) => midiNumber({ name, octave: 4 }));
    expect(new Set(midis).size).toBe(12);
    expect(midis).toEqual([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71]);
  });
});

describe('noteFromMidiNumber', () => {
  it('rebuilds the documented examples', () => {
    expect(noteFromMidiNumber(60)).toEqual({ name: 'C', octave: 4 });
    expect(noteFromMidiNumber(53)).toEqual({ name: 'F', octave: 3 });
    expect(noteFromMidiNumber(71)).toEqual({ name: 'H', octave: 4 });
  });

  it('round-trips every note name at every octave digit', () => {
    for (const name of ALL_NOTE_NAMES) {
      for (const octave of [0, 3, 4, 8]) {
        const note: Note = { name, octave };
        expect(noteFromMidiNumber(midiNumber(note))).toEqual(note);
      }
    }
  });
});

describe('compareNotes', () => {
  it('orders chromatically across the H→C octave wrap', () => {
    expect(compareNotes({ name: 'F', octave: 3 }, { name: 'Fis', octave: 3 })).toBeLessThan(0);
    expect(compareNotes({ name: 'H', octave: 3 }, { name: 'C', octave: 4 })).toBeLessThan(0);
    expect(compareNotes({ name: 'G', octave: 3 }, { name: 'F', octave: 3 })).toBeGreaterThan(0);
  });
});

describe('notesEqual', () => {
  it('treats identical pitches as equal and neighbours as different', () => {
    expect(notesEqual({ name: 'F', octave: 3 }, { name: 'F', octave: 3 })).toBe(true);
    expect(notesEqual({ name: 'H', octave: 3 }, { name: 'C', octave: 4 })).toBe(false);
    expect(notesEqual({ name: 'C', octave: 4 }, { name: 'Cis', octave: 4 })).toBe(false);
  });
});

describe('formatNote', () => {
  it('renders the canonical string form used for file names and DOM keys', () => {
    expect(formatNote({ name: 'Fis', octave: 3 })).toBe('Fis3');
    expect(formatNote({ name: 'H', octave: 4 })).toBe('H4');
  });
});
