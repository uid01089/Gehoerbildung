/*
 * Entry point and composition root (design.md §3.3): constructs catalog, audio
 * engine, views and the application core with constructor-injected
 * dependencies, wires the late-bound UI handlers and starts the session (flow
 * S5). Contains no domain logic and no console output.
 */

import { AppCore } from './core/app-core';
import type {
  AppCore as AppCoreContract,
  AudioEngine,
  NoteCatalog as NoteCatalogContract,
  StatisticsStore,
} from './core/types';
import { WebAudioEngine } from './infrastructure/audio-engine';
import { NoteCatalog } from './infrastructure/note-catalog';
import { DEFAULT_SOUNDFONT_BASE_URL } from './infrastructure/soundfont-loader';
import { InMemoryStatisticsStore, LocalStatisticsStore } from './infrastructure/statistics-storage';
import { noteManifest } from './infrastructure/generated-note-manifest';
import { setupTestMode } from './testing/test-adapter';
import { AppView, type AppViewHandlers } from './ui/app-view';
import type { PitchRange } from './domain/music/pitch-range';
import type { Random } from './domain/game/game-machine';
import type { Note } from './domain/music/note';
import { registerSW } from 'virtual:pwa-register';
import './ui/styles.css';

const testMode = setupTestMode();
const catalog: NoteCatalogContract = testMode ? testMode.catalog : new NoteCatalog(noteManifest);
/**
 * REQ-072: the engine serves the bundled catalog tones by default and can
 * switch to soundfont instruments from the gleitz CDN at runtime; the base
 * URL is composition-root configuration.
 */
const engine: AudioEngine = testMode
  ? testMode.engine
  : new WebAudioEngine(catalog, DEFAULT_SOUNDFONT_BASE_URL);
const random: Random = testMode ? testMode.random : Math.random;

/**
 * DD-15 boot guard: even READING `window.localStorage` can throw in browsers
 * that block storage entirely — without this guard the whole app would fail
 * to boot. The fallback keeps the game fully playable; only the statistics
 * history is session-local in that case (REQ-069 AC4), which is reported
 * once after the session starts.
 */
let storageUnavailable = false;

function createStatisticsStore(): StatisticsStore {
  try {
    return new LocalStatisticsStore(window.localStorage);
  } catch {
    storageUnavailable = true;
    return new InMemoryStatisticsStore();
  }
}

const statisticsStore: StatisticsStore = createStatisticsStore();

/**
 * Late-bound handler container: the views are constructed first (they need DOM
 * and the catalog notes) and call these properties at event time; the
 * properties are redirected to the AppCore as soon as it exists (§3.3).
 */
const handlers: AppViewHandlers = {
  onKeyPress: (_note: Note) => {},
  onKeyRelease: () => {},
  onGameStart: () => {},
  onGameAbort: () => {},
  onRangeSelected: (_range: PitchRange) => {},
  onReferenceSelected: (_note: Note | null) => {},
  onSoundSourceSelected: (_sourceId: string | null) => {},
  onLabelsToggled: () => {},
  onHalftonesToggled: () => {},
  onStatisticsToggled: () => {},
  onStatisticsBack: () => {},
  onStatisticsClearRequested: () => {},
  onStatisticsClearConfirmed: () => {},
  onStatisticsClearCancelled: () => {},
};

const view = new AppView(handlers, catalog.availableNotes());
const core: AppCoreContract = new AppCore({
  catalog,
  engine,
  view,
  random,
  statisticsStore,
  clock: () => new Date(),
});
handlers.onKeyPress = (note) => core.onKeyPress(note);
handlers.onKeyRelease = () => core.onKeyRelease();
handlers.onGameStart = () => core.onGameStart();
handlers.onGameAbort = () => core.onGameAbort();
handlers.onRangeSelected = (range) => core.onRangeSelected(range);
handlers.onReferenceSelected = (note) => core.onReferenceSelected(note);
handlers.onSoundSourceSelected = (sourceId) => core.onSoundSourceSelected(sourceId);
handlers.onLabelsToggled = () => core.onLabelsToggled();
handlers.onHalftonesToggled = () => core.onHalftonesToggled();
handlers.onStatisticsToggled = () => core.onStatisticsToggled();
handlers.onStatisticsBack = () => core.onStatisticsBack();
handlers.onStatisticsClearRequested = () => core.onStatisticsClearRequested();
handlers.onStatisticsClearConfirmed = () => core.onStatisticsClearConfirmed();
handlers.onStatisticsClearCancelled = () => core.onStatisticsClearCancelled();

core.startSession();

// REQ-069 AC4 (NFR-007): storage fully blocked — the history will not survive
// a reload in this session; the user gets one clear notice, the game runs on.
if (storageUnavailable) {
  view.showMessage('statisticsSaveFailed');
}

// PWA registration (REQ-002) — build artifact only, no application logic.
registerSW();
