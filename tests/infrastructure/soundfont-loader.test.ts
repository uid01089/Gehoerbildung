import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SoundfontBufferLoader,
  SoundfontUnavailableError,
  parseSoundfontScript,
} from '../../src/infrastructure/soundfont-loader';

/** Synthetic script shaped like the real CDN files (headers, quoted keys, trailing comma). */
const SCRIPT_TEXT = [
  "if (typeof(MIDI) === 'undefined') var MIDI = {};",
  "if (typeof(MIDI.Soundfont) === 'undefined') MIDI.Soundfont = {};",
  'MIDI.Soundfont.test_instrument = {',
  '"midiOctave": 0,',
  '"name": "test_instrument",',
  '"A0": "data:audio/mp3;base64,QTEL",',
  '"C4": "data:audio/mp3;base64,QVJD",',
  '"Db4": "data:audio/mp3;base64,Q0RQ",',
  '"Bb4": "data:audio/mp3;base64,QkJC",',
  '"C8": "data:audio/mp3;base64,RU5E",',
  '',
  '}',
].join('\n');

describe('parseSoundfontScript', () => {
  it('maps the soundfont keys to MIDI numbers, flats included', () => {
    const samples = parseSoundfontScript(SCRIPT_TEXT, 'test_instrument');
    expect(samples.get(21)).toBe('data:audio/mp3;base64,QTEL'); // A0
    expect(samples.get(60)).toBe('data:audio/mp3;base64,QVJD'); // C4
    expect(samples.get(61)).toBe('data:audio/mp3;base64,Q0RQ'); // Db4
    expect(samples.get(70)).toBe('data:audio/mp3;base64,QkJC'); // Bb4
    expect(samples.get(108)).toBe('data:audio/mp3;base64,RU5E'); // C8
    expect(samples.size).toBe(5); // foreign keys (name, midiOctave) are skipped
  });

  it('accepts sharp spellings as well (defensive)', () => {
    const samples = parseSoundfontScript('MIDI.Soundfont.x = {\n"C#4": "data:x",\n}', 'x');
    expect(samples.get(61)).toBe('data:x');
  });

  it('rejects a script without the instrument assignment', () => {
    expect(() => parseSoundfontScript('MIDI.Soundfont.other = {\n}', 'test_instrument')).toThrow(
      SoundfontUnavailableError,
    );
  });

  it('rejects a malformed object literal', () => {
    expect(() => parseSoundfontScript('MIDI.Soundfont.x = no braces here', 'x')).toThrow(
      SoundfontUnavailableError,
    );
  });

  it('rejects a script without any usable samples', () => {
    expect(() => parseSoundfontScript('MIDI.Soundfont.x = {\n"name": "x",\n}', 'x')).toThrow(
      SoundfontUnavailableError,
    );
  });
});

function fakeResponse(body: string, ok = true, status = 200): Response {
  return { ok, status, text: async () => body } as unknown as Response;
}

function fakeAudioContext(decoded: ArrayBuffer[]): AudioContext {
  return {
    decodeAudioData: async () => {
      const buffer = Symbol('buffer') as unknown as ArrayBuffer;
      decoded.push(buffer);
      return buffer;
    },
  } as unknown as AudioContext;
}

describe('SoundfontBufferLoader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the script once and decodes tones through the given context', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url).endsWith('test_instrument-mp3.js')) {
        return fakeResponse(SCRIPT_TEXT);
      }
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as unknown as Response;
    });
    vi.stubGlobal('fetch', fetchMock);
    const decoded: ArrayBuffer[] = [];
    const context = fakeAudioContext(decoded);
    const loader = new SoundfontBufferLoader('https://cdn.example/soundfonts/', 'test_instrument');

    const c4 = await loader.loadBuffer({ name: 'C', octave: 4 }, context);
    const ais4 = await loader.loadBuffer({ name: 'Ais', octave: 4 }, context); // Bb4 key
    expect(decoded).toHaveLength(2);
    expect(c4).toBe(decoded[0]);
    expect(ais4).toBe(decoded[1]);
    expect(fetchMock).toHaveBeenCalledTimes(3); // one script fetch + two data-URI fetches
  });

  it('normalizes a base URL without a trailing slash', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url) === 'https://cdn.example/soundfonts/test_instrument-mp3.js') {
        return fakeResponse(SCRIPT_TEXT);
      }
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as unknown as Response;
    });
    vi.stubGlobal('fetch', fetchMock);
    const loader = new SoundfontBufferLoader('https://cdn.example/soundfonts', 'test_instrument');
    await loader.loadBuffer({ name: 'C', octave: 4 }, fakeAudioContext([]));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails fast with a cached source error when the script cannot be fetched', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('network down');
    });
    vi.stubGlobal('fetch', fetchMock);
    const loader = new SoundfontBufferLoader('https://cdn.example/', 'test_instrument');

    await expect(loader.loadBuffer({ name: 'C', octave: 4 }, fakeAudioContext([]))).rejects.toThrow(
      SoundfontUnavailableError,
    );
    await expect(loader.loadBuffer({ name: 'D', octave: 4 }, fakeAudioContext([]))).rejects.toThrow(
      SoundfontUnavailableError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1); // no repeated script attempts (REQ-020 rule)
  });

  it('fails fast with a cached source error on a non-OK response', async () => {
    const fetchMock = vi.fn(async () => fakeResponse('not found', false, 404));
    vi.stubGlobal('fetch', fetchMock);
    const loader = new SoundfontBufferLoader('https://cdn.example/', 'test_instrument');

    await expect(loader.loadBuffer({ name: 'C', octave: 4 }, fakeAudioContext([]))).rejects.toThrow(
      SoundfontUnavailableError,
    );
  });

  it('rejects a tone outside the soundfont key range with a per-note error', async () => {
    const fetchMock = vi.fn(async () => fakeResponse(SCRIPT_TEXT));
    vi.stubGlobal('fetch', fetchMock);
    const loader = new SoundfontBufferLoader('https://cdn.example/', 'test_instrument');

    // Ais5 = MIDI 82 — present in real soundfonts; use one clearly absent: C9 = 120
    await expect(loader.loadBuffer({ name: 'C', octave: 9 }, fakeAudioContext([]))).rejects.toThrow(
      /no sample for C9/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
