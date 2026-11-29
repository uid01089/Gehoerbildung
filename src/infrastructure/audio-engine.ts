import type { AudioEngine, NoteBufferLoader, NoteCatalog, RangePreparation } from '../core/types';
import { formatNote, type Note } from '../domain/music/note';
import { enumerateRange, type PitchRange } from '../domain/music/pitch-range';
import {
  DEFAULT_SOUNDFONT_BASE_URL,
  SoundfontBufferLoader,
  SoundfontUnavailableError,
} from './soundfont-loader';

/** Fixed gap between two tones of one ordered sequence (design.md DD-1, OF-A-2). */
export const SEQUENCE_GAP_SECONDS = 0.4;

/** Fade-out of a tone exactly up to the start of the next slot (DD-1). */
export const SLOT_FADE_SECONDS = 0.04;

/** Fade duration when a playback order interrupts the running one (REQ-022). */
export const INTERRUPT_FADE_SECONDS = 0.015;

/** Range size above which decoding switches to on-demand + background sweep (DD-2, OF-A-4). */
export const LAZY_DECODE_THRESHOLD = 24;

interface ActiveSource {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

/**
 * Tone-data acquisition from the bundled catalog tones (REQ-020/021): one
 * MP3 file per tone, convention-owned by the {@link NoteCatalog}.
 */
export class CatalogBufferLoader implements NoteBufferLoader {
  private readonly catalog: NoteCatalog;

  constructor(catalog: NoteCatalog) {
    this.catalog = catalog;
  }

  async loadBuffer(note: Note, context: AudioContext): Promise<AudioBuffer> {
    const response = await fetch(this.catalog.filePath(note));
    if (!response.ok) {
      throw new Error(`Failed to load ${formatNote(note)}: HTTP ${response.status}`);
    }
    const data = await response.arrayBuffer();
    return context.decodeAudioData(data);
  }
}

/**
 * Web Audio implementation of the AudioEngine contract (design.md §6).
 *
 * Pre-decodes ranges (full mode up to {@link LAZY_DECODE_THRESHOLD} tones,
 * on-demand + sequential background sweep above it, no buffer eviction).
 * `playNotes` interrupts any running playback immediately (Ablöse, REQ-022)
 * and schedules the notes as a slot sequence on the AudioContext clock so
 * that never two tones sound at once (REQ-022 AC3); the LAST tone of an order
 * decays naturally. Undecoded tones hold the chain and start as soon as their
 * buffer is ready ("play-when-ready").
 *
 * The tone data comes from a swappable {@link NoteBufferLoader} (REQ-072):
 * bundled catalog tones by default, soundfont instruments on demand. Buffer
 * cache and failure markers are per source and cleared on every switch.
 */
export class WebAudioEngine implements AudioEngine {
  private readonly catalog: NoteCatalog;
  private readonly soundfontBaseUrl: string;
  private loader: NoteBufferLoader;
  private context: AudioContext | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly failedNoteKeys = new Set<string>();
  private readonly noteErrorHandlers: Array<(note: Note) => void> = [];
  private readonly soundSourceErrorHandlers: Array<() => void> = [];
  private readonly activeSources = new Set<ActiveSource>();
  private orderRunId = 0;
  /** Set once the active soundfont source reported a source-level failure (REQ-072). */
  private sourceFailed = false;
  private silentUnlockBuffer: AudioBuffer | null = null;
  /**
   * Set when a resume attempt failed or did not reach `running`: some iOS
   * WebKit versions refuse to resume a context that was created outside a
   * user gesture. The next `unlock()` call (a fresh gesture) then rebuilds
   * the context synchronously inside that gesture, which iOS accepts.
   */
  private needsFreshContext = false;
  /**
   * Whether the current context was created synchronously inside a user
   * gesture. iOS WebKit may report a pre-gesture context as `running` after
   * a successful resume yet keep it silent — the reliable unlock is a
   * context created within the gesture, so the first `unlock()` replaces any
   * pre-gesture context (deterministic, not relying on resume() success).
   */
  private contextCreatedInGesture = false;

  constructor(catalog: NoteCatalog, soundfontBaseUrl: string = DEFAULT_SOUNDFONT_BASE_URL) {
    this.catalog = catalog;
    this.soundfontBaseUrl = soundfontBaseUrl;
    this.loader = new CatalogBufferLoader(catalog);
    // iOS `interrupted` / tab switch: try to recover playback when visible again;
    // failing that, the next user gesture calls unlock() (design.md §6.4).
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        this.resumeWhenVisible();
      });
      // WebKit recognises `pointerup`/`touchend`/`click` — not `pointerdown` —
      // as user activation for audio unlocking; retry the unlock on every such
      // gesture (idempotent: early-returns once the context is running).
      for (const gestureType of ['pointerup', 'touchend', 'click'] as const) {
        document.addEventListener(gestureType, () => {
          this.unlock();
        });
      }
    }
  }

  /** Pre-decodes the range; resolves (never rejects) with per-note failures. */
  prepareRange(range: PitchRange): Promise<RangePreparation> {
    this.ensureContext();
    const notes = enumerateRange(range);
    if (notes.length > LAZY_DECODE_THRESHOLD) {
      void this.decodeSequentially(notes);
      return Promise.resolve({ range, failedNotes: [] });
    }
    return Promise.allSettled(notes.map((note) => this.ensureBuffer(note))).then((results) => ({
      range,
      failedNotes: notes.filter((_, index) => results[index].status === 'rejected'),
    }));
  }

  /**
   * Starts one ordered playback order and interrupts the running one (Ablöse).
   * An empty list behaves defensively like {@link stopPlayback}.
   */
  playNotes(notes: readonly Note[]): void {
    this.orderRunId += 1;
    this.interruptActiveSources();
    if (notes.length === 0) {
      return;
    }
    void this.runOrder(this.orderRunId, notes);
  }

  /** Stops the running playback without a follow-up order. */
  stopPlayback(): void {
    this.orderRunId += 1;
    this.interruptActiveSources();
  }

  /**
   * Resumes the AudioContext; must be called synchronously inside a user
   * gesture handler. A silent probe buffer started within the same gesture
   * helps older mobile WebKit variants to unlock playback. If a resume
   * attempt fails or does not reach `running` (iOS WebKit refuses to resume
   * a context created outside a gesture), the next call rebuilds the context
   * synchronously inside that gesture.
   */
  unlock(): void {
    if (this.needsFreshContext || (this.context !== null && !this.contextCreatedInGesture)) {
      // Deterministic iOS unlock: never play through a context that was
      // created outside a user gesture — replace it inside this gesture
      // (iOS WebKit may report such a context as `running` yet keep it silent).
      this.recreateContextInGesture();
      return;
    }
    const contextBefore = this.context;
    const context = this.ensureContext();
    if (contextBefore === null) {
      this.contextCreatedInGesture = true; // created just now, inside this gesture
    }
    if (context.state === 'running') {
      return;
    }
    this.playSilentUnlockProbe(context);
    void context.resume().then(
      () => {
        if (this.context === context && context.state !== 'running') {
          this.needsFreshContext = true; // rebuild in the next gesture (§6.4)
        }
      },
      () => {
        this.needsFreshContext = true; // resume rejected — rebuild in the next gesture
      },
    );
  }

  /**
   * Replaces the current context with one created synchronously inside the
   * current user gesture (iOS accepts in-gesture creation and starts it
   * unlocked). Cached buffers stay usable — an `AudioBuffer` is not bound to
   * a context; sources of the abandoned context decay silently.
   */
  private recreateContextInGesture(): void {
    this.needsFreshContext = false;
    this.contextCreatedInGesture = true;
    const previous = this.context;
    const context = new AudioContext();
    this.context = context;
    this.playSilentUnlockProbe(context);
    // The previous context is deliberately NOT closed: `decodeAudioData`
    // calls still in flight on it must complete (closing would reject them
    // and falsely mark tones as broken). It holds no audible sources — it
    // never ran — and is simply abandoned for garbage collection.
    void previous;
  }

  /** Registers a handler for per-note load/decode failures (REQ-020 AC2). */
  onNoteError(handler: (note: Note) => void): void {
    this.noteErrorHandlers.push(handler);
  }

  /**
   * Switches the tone source at runtime (REQ-072): `null` returns to the
   * bundled catalog tones, otherwise a soundfont instrument is loaded from
   * {@link DEFAULT_SOUNDFONT_BASE_URL} (overridable at composition time).
   * Cached buffers and failure markers belong to the old source and are
   * discarded; the source-failure latch resets so a later switch can report
   * a fresh failure. Running playback is stopped by the core beforehand.
   */
  setSoundSource(sourceId: string | null): void {
    this.loader =
      sourceId === null
        ? new CatalogBufferLoader(this.catalog)
        : new SoundfontBufferLoader(this.soundfontBaseUrl, sourceId);
    this.buffers.clear();
    this.failedNoteKeys.clear();
    this.sourceFailed = false;
  }

  /** Registers a handler for source-level load failures (REQ-072 AC4). */
  onSoundSourceError(handler: () => void): void {
    this.soundSourceErrorHandlers.push(handler);
  }

  /** Reports a source-level failure once per source (REQ-072 AC4, DD-15 pattern). */
  private emitSoundSourceError(): void {
    if (this.sourceFailed) {
      return;
    }
    this.sourceFailed = true;
    for (const handler of this.soundSourceErrorHandlers) {
      handler();
    }
  }

  private async runOrder(runId: number, notes: readonly Note[]): Promise<void> {
    let previous: ActiveSource | null = null;
    let previousStart: number | null = null;
    for (const note of notes) {
      let buffer: AudioBuffer;
      try {
        buffer = await this.ensureBuffer(note);
      } catch {
        // Broken note: report it and let the rest of the chain continue immediately.
        this.emitNoteError(note);
        previousStart = null;
        continue;
      }
      if (runId !== this.orderRunId) {
        return; // superseded by a newer order — its Ablöse already stopped us
      }
      const context = this.ensureContext();
      const start: number =
        previousStart === null
          ? context.currentTime
          : Math.max(previousStart + SEQUENCE_GAP_SECONDS, context.currentTime);
      const active = this.startSource(buffer, start);
      if (previous !== null) {
        this.fadeOutAt(previous, start); // prior tone ends exactly when this one begins
      }
      previous = active;
      previousStart = start;
    }
  }

  private startSource(buffer: AudioBuffer, startTime: number): ActiveSource {
    const context = this.ensureContext();
    const gain = context.createGain();
    gain.connect(context.destination);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start(startTime);
    const active: ActiveSource = { source, gain };
    this.activeSources.add(active);
    source.onended = () => {
      this.activeSources.delete(active);
    };
    return active;
  }

  /** Fades a tone out so it ends exactly when the next slot begins (DD-1). */
  private fadeOutAt(active: ActiveSource, endTime: number): void {
    const fadeStart = Math.max(endTime - SLOT_FADE_SECONDS, 0);
    const gain = active.gain.gain;
    gain.setValueAtTime(1, fadeStart);
    gain.linearRampToValueAtTime(0, endTime);
    this.stopSourceAt(active, endTime);
  }

  private interruptActiveSources(): void {
    if (!this.context || this.activeSources.size === 0) {
      return;
    }
    const now = this.context.currentTime;
    for (const active of [...this.activeSources]) {
      const gain = active.gain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
      gain.linearRampToValueAtTime(0, now + INTERRUPT_FADE_SECONDS);
      this.stopSourceAt(active, now + INTERRUPT_FADE_SECONDS);
      this.activeSources.delete(active);
    }
  }

  private stopSourceAt(active: ActiveSource, stopTime: number): void {
    try {
      active.source.stop(stopTime);
    } catch {
      // A source that already ended naturally cannot be stopped again — harmless.
    }
  }

  private async ensureBuffer(note: Note): Promise<AudioBuffer> {
    const key = formatNote(note);
    const cached = this.buffers.get(key);
    if (cached) {
      return cached;
    }
    if (this.failedNoteKeys.has(key)) {
      throw new Error(`Note ${key} previously failed to load or decode`);
    }
    const context = this.ensureContext();
    try {
      const buffer = await this.loader.loadBuffer(note, context);
      this.buffers.set(key, buffer);
      return buffer;
    } catch (error) {
      this.failedNoteKeys.add(key); // no repeated fetch/decode attempts for a broken note
      if (error instanceof SoundfontUnavailableError) {
        // The source itself failed — reported once (REQ-072 AC4), while the
        // per-note failure still excludes every tone from the playable pool.
        this.emitSoundSourceError();
      }
      throw error;
    }
  }

  /** Background sweep for lazy mode: decodes one note at a time, ascending. */
  private async decodeSequentially(notes: readonly Note[]): Promise<void> {
    for (const note of notes) {
      try {
        await this.ensureBuffer(note);
      } catch {
        this.emitNoteError(note);
      }
    }
  }

  private emitNoteError(note: Note): void {
    for (const handler of this.noteErrorHandlers) {
      handler(note);
    }
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
    }
    return this.context;
  }

  private playSilentUnlockProbe(context: AudioContext): void {
    if (!this.silentUnlockBuffer) {
      this.silentUnlockBuffer = context.createBuffer(1, 128, context.sampleRate);
    }
    const source = context.createBufferSource();
    source.buffer = this.silentUnlockBuffer;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(context.destination);
    source.start();
  }

  private resumeWhenVisible(): void {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') {
      return;
    }
    if (this.context && this.context.state !== 'running') {
      void this.context.resume().catch(() => {
        this.needsFreshContext = true; // the next user gesture rebuilds the context (§6.4)
      });
    }
  }
}
