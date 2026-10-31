import { describe, expect, it } from 'vitest';
import { formatNote, midiNumber } from '../../../src/domain/music/note';
import {
  countNotes,
  DEFAULT_RANGE,
  enumerateRange,
  validateRange,
  type PitchRange,
} from '../../../src/domain/music/pitch-range';

describe('DEFAULT_RANGE', () => {
  it('is F3–F4 as confirmed by the user (REQ-035, A-12)', () => {
    expect(formatNote(DEFAULT_RANGE.lowestNote)).toBe('F3');
    expect(formatNote(DEFAULT_RANGE.highestNote)).toBe('F4');
  });
});

describe('countNotes', () => {
  it('counts the standard range as 13 tones (boundary notes included)', () => {
    expect(countNotes(DEFAULT_RANGE)).toBe(13);
  });

  it('counts a single semitone step as two tones', () => {
    const range: PitchRange = {
      lowestNote: { name: 'F', octave: 3 },
      highestNote: { name: 'Fis', octave: 3 },
    };
    expect(countNotes(range)).toBe(2);
  });
});

describe('enumerateRange', () => {
  it('enumerates 13 ascending notes including black keys and both boundaries', () => {
    const notes = enumerateRange(DEFAULT_RANGE);
    expect(notes).toHaveLength(13);
    expect(formatNote(notes[0])).toBe('F3');
    expect(formatNote(notes[notes.length - 1])).toBe('F4');
    const formatted = notes.map(formatNote);
    expect(formatted).toEqual([
      'F3',
      'Fis3',
      'G3',
      'Gis3',
      'A3',
      'Ais3',
      'H3',
      'C4',
      'Cis4',
      'D4',
      'Dis4',
      'E4',
      'F4',
    ]);
  });

  it('returns strictly ascending notes by MIDI number', () => {
    const notes = enumerateRange(DEFAULT_RANGE);
    for (let i = 1; i < notes.length; i += 1) {
      expect(midiNumber(notes[i])).toBe(midiNumber(notes[i - 1]) + 1);
    }
  });
});

describe('validateRange', () => {
  it('accepts the standard range', () => {
    expect(validateRange(DEFAULT_RANGE)).toEqual({ outcome: 'valid' });
  });

  it('rejects a reversed range as lowerAboveUpper (REQ-031 AC1)', () => {
    const reversed: PitchRange = {
      lowestNote: { name: 'F', octave: 4 },
      highestNote: { name: 'F', octave: 3 },
    };
    expect(validateRange(reversed)).toEqual({ outcome: 'invalid', reason: 'lowerAboveUpper' });
  });

  it('rejects a single-tone range as tooShort (REQ-031 AC2)', () => {
    const single: PitchRange = {
      lowestNote: { name: 'F', octave: 3 },
      highestNote: { name: 'F', octave: 3 },
    };
    expect(validateRange(single)).toEqual({ outcome: 'invalid', reason: 'tooShort' });
  });

  it('accepts a two-tone range (minimum for REQ-044 AC2)', () => {
    const twoTones: PitchRange = {
      lowestNote: { name: 'F', octave: 3 },
      highestNote: { name: 'Fis', octave: 3 },
    };
    expect(validateRange(twoTones)).toEqual({ outcome: 'valid' });
  });
});
