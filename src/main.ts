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
} from './core/types';
import { WebAudioEngine } from './infrastructure/audio-engine';
import { NoteCatalog } from './infrastructure/note-catalog';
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
const engine: AudioEngine = testMode ? testMode.engine : new WebAudioEngine(catalog);
const random: Random = testMode ? testMode.random : Math.random;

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
  onLabelsToggled: () => {},
  onHalftonesToggled: () => {},
};

const view = new AppView(handlers, catalog.availableNotes());
const core: AppCoreContract = new AppCore({ catalog, engine, view, random });
handlers.onKeyPress = (note) => core.onKeyPress(note);
handlers.onKeyRelease = () => core.onKeyRelease();
handlers.onGameStart = () => core.onGameStart();
handlers.onGameAbort = () => core.onGameAbort();
handlers.onRangeSelected = (range) => core.onRangeSelected(range);
handlers.onLabelsToggled = () => core.onLabelsToggled();
handlers.onHalftonesToggled = () => core.onHalftonesToggled();

core.startSession();

// PWA registration (REQ-002) — build artifact only, no application logic.
registerSW();
