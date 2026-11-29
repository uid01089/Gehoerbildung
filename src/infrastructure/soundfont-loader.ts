import type { NoteBufferLoader } from '../core/types';
import { formatNote, midiNumber, type Note } from '../domain/music/note';

/**
 * MIDI.js soundfont CDN (Nutzerwunsch REQ-072): the MusyngKite collection of
 * the `gleitz/midi-js-soundfonts` repository. Overridable at composition
 * time (e.g. the `FluidR3_GM` flavour of the same repository).
 */
export const DEFAULT_SOUNDFONT_BASE_URL = 'https://gleitz.github.io/midi-js-soundfonts/MusyngKite/';

/**
 * Names of the twelve semitones starting at C as they appear in the soundfont
 * script keys — the black keys are spelled with flats (`Db1`, `Eb1`, `Gb1`,
 * `Ab1`, `Bb0`), the range is A0 (MIDI 21) … C8 (MIDI 108).
 */
const SOUNDFONT_KEY_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

/**
 * Marks a failure of the soundfont source itself (fetch, HTTP status or
 * parse) as distinct from a single broken tone: the engine reports it once
 * per source switch via `onSoundSourceError` (REQ-072 AC4) instead of
 * blaming every tone individually.
 */
export class SoundfontUnavailableError extends Error {}

/**
 * Parses one `MIDI.Soundfont.<instrument> = { ... }` script from the soundfont
 * CDN into a MIDI-number → data-URI map. The scripts are near-JSON object
 * literals (quoted keys, quoted data-URI values) but carry a trailing comma
 * and header lines, so a marker-based slice plus trailing-comma repair makes
 * them JSON-parseable — no script evaluation of fetched code (CSP-safe).
 */
export function parseSoundfontScript(
  text: string,
  instrumentId: string,
): ReadonlyMap<number, string> {
  const marker = `MIDI.Soundfont.${instrumentId} = `;
  const markerIndex = text.indexOf(marker);
  if (markerIndex === -1) {
    throw new SoundfontUnavailableError(`Soundfont script for ${instrumentId} has no assignment`);
  }
  const start = text.indexOf('{', markerIndex);
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new SoundfontUnavailableError(`Soundfont script for ${instrumentId} is malformed`);
  }
  let parsed: Record<string, unknown>;
  try {
    // The object literal uses quoted keys/values but a trailing comma before
    // the closing brace — removed so JSON.parse accepts the slice.
    parsed = JSON.parse(text.slice(start, end + 1).replace(/,(\s*})/, '$1')) as Record<
      string,
      unknown
    >;
  } catch (error) {
    throw new SoundfontUnavailableError(`Soundfont script for ${instrumentId} is not parseable`, {
      cause: error,
    });
  }
  const samples = new Map<number, string>();
  for (const [key, value] of Object.entries(parsed)) {
    const midi = soundfontKeyToMidi(key);
    if (midi !== null && typeof value === 'string') {
      samples.set(midi, value);
    }
  }
  if (samples.size === 0) {
    throw new SoundfontUnavailableError(`Soundfont ${instrumentId} contains no samples`);
  }
  return samples;
}

/** MIDI number of a soundfont key (`Bb4` → 70, `C4` → 60); null for foreign keys. */
function soundfontKeyToMidi(key: string): number | null {
  const match = /^([A-G])([#b]?)(-?\d+)$/.exec(key);
  if (match === null) {
    return null;
  }
  const semitone = SOUNDFONT_KEY_SEMITONES[`${match[1]}${match[2]}`];
  if (semitone === undefined) {
    return null;
  }
  return (Number(match[3]) + 1) * 12 + semitone;
}

/**
 * Tone-data loader backed by a MIDI.js soundfont instrument (REQ-072): fetches
 * the instrument script once (base64-embedded MP3 samples per key) and decodes
 * the requested tones on demand. A failed script load is cached — every tone
 * then fails fast with the same {@link SoundfontUnavailableError}, mirroring
 * the engine's "no repeated attempts for broken data" rule (REQ-020).
 */
export class SoundfontBufferLoader implements NoteBufferLoader {
  private readonly baseUrl: string;
  private readonly instrumentId: string;
  private script: Promise<ReadonlyMap<number, string>> | null = null;

  /** @param baseUrl soundfont collection root (e.g. {@link DEFAULT_SOUNDFONT_BASE_URL}) */
  constructor(baseUrl: string, instrumentId: string) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    this.instrumentId = instrumentId;
  }

  async loadBuffer(note: Note, context: AudioContext): Promise<AudioBuffer> {
    const samples = await this.ensureScript();
    const dataUri = samples.get(midiNumber(note));
    if (dataUri === undefined) {
      throw new Error(`Soundfont ${this.instrumentId} has no sample for ${formatNote(note)}`);
    }
    const response = await fetch(dataUri); // data: URIs are fetchable directly
    if (!response.ok) {
      throw new Error(`Failed to decode ${formatNote(note)}: HTTP ${response.status}`);
    }
    const data = await response.arrayBuffer();
    return context.decodeAudioData(data);
  }

  private ensureScript(): Promise<ReadonlyMap<number, string>> {
    if (this.script === null) {
      this.script = this.fetchScript();
    }
    return this.script;
  }

  private async fetchScript(): Promise<ReadonlyMap<number, string>> {
    const url = `${this.baseUrl}${this.instrumentId}-mp3.js`;
    let response: Response;
    try {
      response = await fetch(url);
    } catch (cause) {
      throw new SoundfontUnavailableError(`Failed to load soundfont ${this.instrumentId}`, {
        cause,
      });
    }
    if (!response.ok) {
      throw new SoundfontUnavailableError(
        `Failed to load soundfont ${this.instrumentId}: HTTP ${response.status}`,
      );
    }
    let text: string;
    try {
      text = await response.text();
    } catch (cause) {
      throw new SoundfontUnavailableError(`Failed to read soundfont ${this.instrumentId}`, {
        cause,
      });
    }
    return parseSoundfontScript(text, this.instrumentId);
  }
}
