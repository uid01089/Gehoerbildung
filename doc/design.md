# Design — Gehörbildungs-App

|             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Version** | 1.0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Datum**   | 2026-11-29                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Status**  | Entwurf — zur Freigabe vorgelegt (Nutzerentscheid 2026-11-01: Wochenansicht, 30-Tage-Fenster, localStorage bestätigt — eingearbeitet, requirements.md §3.6 G1–G4; der Nutzerwunsch 2026-11-01 REQ-067–070 war in v0.7 eingearbeitet; v0.6 hatte den Halbtöne-Umschalter REQ-066 verarbeitet, v0.5 Abbrechen-Knopf REQ-064 und Halten/Loslassen im freien Spiel REQ-065, v0.4 den Nutzerentscheid zur Tastenton-Priorität REQ-042; v0.9 verarbeitet den Nutzerwunsch 2026-11-28 — Referenzton REQ-071, Entscheidungen H1–H5, requirements.md §3.7; v1.0 verarbeitet den Nutzerwunsch 2026-11-29 — Klangquelle REQ-072, DD-19, requirements.md §8)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Basis**   | `doc/requirements.md` v1.0 und `doc/architecture.md` v1.1 (freigegeben). Die Architektur-Entscheidungen D1–D5 (Vanilla TypeScript + Vite, PWA mit Precache-SW, Vitest + Playwright, Standard-Tonumfang F3–F4, keine fertige Library E9) werden als verbindlich übernommen; die Nutzerentscheidungen D1–D10 (requirements.md §3.3: Abbrechen-Knopf, Halten/Loslassen im freien Spiel, Monophonie ohne Polyphonie), die Entscheidungen E1–E8 (requirements.md §3.4: Halbtöne-Umschalter REQ-066) und die Entscheidungen F1–F8 (requirements.md §3.5, Nutzerwunsch 2026-11-01: Statistik REQ-067–070 — eigene Ansicht statt Popup F1, Tages-Balkendiagramm F2, unbegrenzte Historie aufsteigend F3, Löschen mit Bestätigung F4, localStorage F5, Schreiben nach jeder Zähler-Änderung F6, Leeransicht F7, Tests gemäß §12 F8) sowie der Nutzerentscheid G1–G4 (§3.6: integrierte Ansicht bestätigt, Wochenansicht je ISO-8601-Kalenderwoche, 30-Tage-Fenster mit Pruning, localStorage bestätigt) und die Architektur-Entscheidungen E10–E13 (localStorage mit Schema-Version, eigene Ansicht statt Popup, DOM/SVG statt Chart-Library, Wochenansicht mit Fenster) und die Entscheidungen H1–H5 (requirements.md §3.7, Nutzerwunsch 2026-11-28: Referenzton REQ-071 — nur vor dem Zielton H1, Standard „Kein Referenzton" H2, Rückfall bei Spielbarkeitsverlust H3) als Arbeitsentscheidungen. |

---

## 1. Zweck und Geltungsbereich

Dieses Dokument konkretisiert die Architektur auf Code-Ebene (architecture.md §15):
Modul-/Dateiaufteilung, Wertetypen, Spiel-Zustandsmaschine, Audio-Engine-Vertrag,
Konkurrenz-/Abbruch-Regeln, Zähler- und Statistik-Modell (Tageswerte, Speicher-
Vertrag, Ansicht), UI-Struktur sowie die offenen Konstanten-Entscheidungen
**OF-A-2** (Pausenlänge) und **OF-A-4** (Lazy-Dekodierungs-Schwellwert). Es
erfindet kein neues Verhalten; alle Präzisierungen gegenüber der Architektur
sind als **DD-Entscheidungen** (§10) markiert und im Sync-Abschnitt (§14)
verzeichnet.

Die Typskizzen sind TypeScript-Skizzen (keine kompilierfähige Norm):
Signaturen und Struktur sind verbindlich, Detailnamen können bei der
Implementierung geringfügig verfeinert werden.

**Sprach-Konvention (Nutzeranforderung, 2026-10-31 — revidiert gegenüber v0.1, siehe DD-8):**
Alle Code-Identifikatoren (Module, Dateinamen, Typen, Funktionen, Variablen,
Konstanten) sind **englisch** und beschreiben den Zweck. Deutsch bleibt bewusst
auf drei Rollen beschränkt: (a) **UI-Strings/Meldungen** als zentrale,
getrennte Konstanten in `ui/texts.ts` (i18n-artig — REQ-060), (b)
**fachliche Datenwerte** der Domäne — deutsche Notennamen (`C`, `Cis`, …, `H`)
und Dateinamen nach Konvention REQ-021 sind Domänen-_Daten_, kein Code, (c)
die Prosa dieses Dokuments. Dateinamen in kebab-case.

---

## 2. Design-Leitsätze (aus dem Software-Design-Skill, bindend)

- **Public Contracts vor Interna:** Schnittstellen (Maschine, Engine, Views)
  sind zuerst definiert; Interna sind austauschbar.
- **Reine Transformationen getrennt von I/O:** Domäne (GameMachine, PitchRange,
  Counters) ist DOM-, Audio- und Timer-frei; Effekte sind sichtbarer Teil der API.
- **Abhängigkeiten injizieren:** Zufall, Uhr, Audio-Engine, Statistik-Speicher,
  Views und Katalog sind Konstruktor-/Funktionsparameter — keine Globals,
  keine Service-Locators.
- **Ein Owner pro State-Anteil:** Der Sitzungszustand (`SessionState`) hat
  genau einen Owner je Feld (§7); abgeleitete Werte (MIDI-Nummer, Quote,
  Button-Label) werden nicht doppelt gespeichert.
- **Kein Framework, keine neuen Laufzeit-Abhängigkeiten** (D5/E9);
  Build-Tools (Vite, vite-plugin-pwa) sind keine Laufzeitabhängigkeiten.
- **Einfachstes Design:** keine Abstraktion ohne mindestens zwei reale
  Nutzer; spekulative Generativität wird vermieden.

---

## 3. Modul- und Dateiaufteilung

### 3.1 Projektstruktur

```
Gehoerbildung/
├─ doc/                              requirements.md · architecture.md · design.md
├─ public/
│  ├─ assets/                        MP3-Tondaten  <Notenname><Oktave>.mp3 (REQ-020/021, A-2)
│  ├─ icons/                         PWA-Icons (minimal)
│  └─ manifest.webmanifest           Web-App-Manifest (REQ-002)
├─ scripts/
│  └─ generate-note-manifest.mjs     Build-Zeit: scannt public/assets, erzeugt NoteManifest (DD-9)
├─ src/
│  ├─ main.ts                        EINSTIEGSPUNKT: Kompositionswurzel — baut Katalog, Engine,
│  │                                 Domäne, Kern und Views zusammen, startet die Sitzung (S5)
│  ├─ core/
│  │  ├─ types.ts                    Verträge (DI-Grenzen): AudioEngine · StatisticsStore ·
│  │  │                              AppView · AppCore · MessageKey · SessionState
│  │  └─ app-core.ts                 AppCore-Klasse: Orchestrierung — UI-Ereignisse → Domäne → Effekte (E7)
│  ├─ domain/                        REIN: kein DOM, kein Audio, keine Timer, kein Storage
│  │  ├─ music/
│  │  │  ├─ note.ts                  Note · NoteName · midiNumber · compareNotes · isBlackKey (§4.1)
│  │  │  └─ pitch-range.ts           PitchRange · validateRange · enumerateRange · DEFAULT_RANGE
│  │  ├─ game/
│  │  │  └─ game-machine.ts          GameState · GameEvent · GameEffect · reduceGameState
│  │  ├─ counters/
│  │  │  └─ counters.ts              CounterState · advanceCounters · accuracyPercentage
│  │  └─ statistics/
│  │     └─ statistics.ts            StatisticsDay · localDateKey · recordStatisticsEvent ·
│  │                                 sortDays (§5.1) — rein, keine I/O
│  ├─ infrastructure/
│  │  ├─ audio-engine.ts             WebAudioEngine — implementiert den AudioEngine-Vertrag
│  │  ├─ note-catalog.ts             NoteCatalog-Klasse — Manifest-Zugriff, Dateipfade (Konvention REQ-021)
│  │  └─ statistics-storage.ts       LocalStatisticsStore — implementiert den StatisticsStore-
│  │                                 Vertrag über localStorage (Einziger localStorage-Kenner, §5.2)
│  └─ ui/
│     ├─ texts.ts                    ZENTRALE deutsche UI-Strings/Meldungen (REQ-060, NFR-007)
│     ├─ app-view.ts                 AppView-Klasse (implementiert AppView), Teil-View-Klassen zusammenführen
│     ├─ keyboard-view.ts            KeyboardView-Klasse: Klaviatur-DOM + Pointer-Eingabe (REQ-010/012/013, REQ-061/062)
│     ├─ controls-view.ts            ControlsView-Klasse: Tonumfang-Selects, Referenzton-Select (REQ-071), Spielstart-Button, Abbruch-Button, Halbtöne-Umschalter, Beschriftungs-Toggle, Statistik-Knopf
│     ├─ statistics-view.ts          StatisticsView-Klasse: Statistik-Ansicht mit Balkendiagramm,
│     │                              Rückkehr- und Löschen-Knopf (REQ-067/068/070, §9.5)
│     └─ status-view.ts              StatusView-Klasse: Zähler/Quote/Feedback-Zeile, Meldungsbereich (REQ-052/053)
├─ index.html                        statisches Gerüst: Kopfzeile, Meldungsbereich, Tastaturbereich,
│                                    Statistik-Ansicht-Bereich (§9.1)
├─ tests/
│  ├─ domain/…                       Vitest (rein, DOM-frei)
│  ├─ core/…                         Vitest mit FakeAudioEngine/FakeAppView/FakeStatisticsStore/FakeClock (DOM-frei)
│  └─ e2e/…                          Playwright-Spezifikationen
├─ vite.config.ts                    Vite + vite-plugin-pwa (Precache, D2/E6), publicDir: 'public'
└─ package.json                      Skripte: dev, build (inkl. Manifest), test (Vitest), e2e (Playwright)
```

### 3.2 Abhängigkeitsrichtungen (nur nach unten, architecture.md §4)

```mermaid
flowchart TD
    MAIN["main.ts — Kompositionswurzel: baut alle Module zusammen, startet die Sitzung"]

    subgraph UI["ui/ — Präsentation (kein eigener Fachzustand)"]
        VIEWS["app-view · keyboard-view · controls-view · status-view · statistics-view"]
        TEXTS["texts.ts — zentrale deutsche UI-Strings/Meldungen"]
    end

    subgraph CORE["core/"]
        APPCORE["app-core.ts — AppCore: Orchestrierung, Effektausführung"]
        TYPES["types.ts — Verträge: AudioEngine · StatisticsStore · AppView · MessageKey · SessionState"]
    end

    subgraph DOMAIN["domain/ — rein: kein DOM, kein Audio, keine Timer, kein Storage"]
        GAME["game-machine.ts — reduceGameState"]
        MUSIC["music/ — Note · PitchRange · DEFAULT_RANGE"]
        COUNTERS["counters.ts — CounterState · advanceCounters · accuracyPercentage"]
        STATISTICS["statistics.ts — StatisticsDay · localDateKey · recordStatisticsEvent · sortDays"]
    end

    subgraph INFRA["infrastructure/"]
        ENGINE["audio-engine.ts — WebAudioEngine"]
        CATALOG["note-catalog.ts — NoteCatalog"]
        MANIFEST["NoteManifest — Build-generiert"]
        STORAGE["statistics-storage.ts — LocalStatisticsStore (localStorage, E10)"]
    end

    MAIN --> UI
    MAIN --> CORE
    MAIN --> DOMAIN
    MAIN --> INFRA

    APPCORE -->|"reduceGameState"| GAME
    APPCORE --> COUNTERS
    APPCORE -->|"recordStatisticsEvent · sortDays"| STATISTICS
    APPCORE -->|"Fachwerte"| MUSIC
    APPCORE -->|"load · save · clear (StatisticsStore-Vertrag)"| STORAGE
    APPCORE -->|"Ereignisse · render-Aufrufe"| VIEWS
    VIEWS -->|"Handler: onKeyPress · onKeyRelease · onGameStart · onGameAbort · onRangeSelected · onLabelsToggled · onHalftonesToggled · onStatisticsToggled · onStatisticsBack · onStatisticsClearRequested · onStatisticsClearConfirmed · onStatisticsClearCancelled"| APPCORE
    APPCORE -.->|"Verträge"| TYPES
    VIEWS -.->|"nur Typen"| TYPES
    ENGINE -.->|"implementiert AudioEngine-Vertrag"| TYPES
    STORAGE -.->|"implementiert StatisticsStore-Vertrag"| TYPES
    VIEWS --> TEXTS
    ENGINE --> CATALOG
    CATALOG --> MANIFEST
    GAME --> MUSIC
```

- **Auflösung der Architektur-Stelle „Katalog ⇄ Audio-Engine“ (§3):** gerichtete
  Kante `AudioEngine → NoteCatalog` (Engine löst Pfade auf und lädt). Der Katalog
  selbst kennt die Engine nicht. „Katalog benötigt Audio-Engine“ aus
  architecture.md §3 wird damit als „die Engine nutzt den Katalog“ realisiert.
- **Auflösung von „Tonumfang-Modell benötigt Tondaten-Katalog“ (§3):** nicht als
  Domäne→Infrastruktur-Kante. Die Auswahl-Optionen der UI werden aus
  `NoteCatalog.availableNotes()` vom **Kern** beliefert (AA-1); die Domäne
  validiert nur den Bereichswert selbst.
- Die **GameMachine** kennt keinen Tonumfang und keine Verfügbarkeit — sie
  erhält den Zielton-Vorrat als Wert im Ereignis (`notePool`, DD-7).
- Die **Schwarz-/Weiß-Klassifikation** lebt genau **einmal** in der Domäne:
  `isBlackKey` (`domain/music/note.ts`, §4.1, A-3/AA-1). Sie wird vom
  zentralen Kern-Filter (§7.3 S7) und von der Tastatur-Ansicht genutzt
  („weiß" = `!isBlackKey(note)` — das view-lokale `WHITE_NOTE_NAMES`-Set
  entfällt; ein Owner statt zweier Wahrheitsgehalte).
- Die Dateinamen-Konvention (REQ-021) kennt ausschließlich `note-catalog.ts`
  (und das Build-Skript); Spiel-Logik und UI arbeiten nur mit `Note`-Werten.
- Der **Statistik-Speicher** (`statistics-storage.ts`) ist die einzige Stelle
  der App, die `localStorage` kennt (E10); der App-Kern kennt nur den
  `StatisticsStore`-Vertrag aus `core/types.ts` (§5.2) — austauschbar für eine
  spätere IndexedDB-Alternative (OF-A-7). Die Statistik-Verlaufs-Domäne (§5.1)
  bleibt wie die übrige Domäne I/O-frei.

### 3.3 Einstiegspunkt (`src/main.ts`)

Reihenfolge (Kompositionswurzel, alles per Konstruktor injiziert):

1. `NoteCatalog`-Klasse aus generiertem Manifest erstellen (`new NoteCatalog(noteManifest)`).
2. `WebAudioEngine`-Klasse mit Katalog erstellen; Vertrag aus `core/types.ts`.
3. Statistik-Store erstellen per `createStatisticsStore()` — try/catch um den
   `window.localStorage`-Zugriff (DD-15-Boot-Guard), Rückfall
   `InMemoryStatisticsStore` bei gesperrtem Storage; Vertrag aus `core/types.ts`
   (§5.2, E10).
4. Views erstellen (`new AppView(handlers, catalog.availableNotes())`; Handler werden
   von ihnen late-bound aufgerufen — siehe unten).
5. `AppCore`-Klasse mit `{ catalog, engine, view, statisticsStore, random: () => Math.random(), clock: () => new Date() }`
   erstellen (AA-4, AA-8) und `core.startSession()` aufrufen → Fluss S5 (§7).
6. PWA-Registrierung (Service Worker) — nur Build-Artefakt, keine Logik.

Die Handler-Bindung folgt der Erzeugungsreihenfolge (erst Views, dann Kern): die
Views halten ein von der Kompositionswurzel übergebenes Handlers-Objekt und
lesen dessen Eigenschaften zur Ereigniszeit (late binding); `main.ts` ersetzt
die Eigenschaften nach der Core-Erzeugung durch Delegation an den Kern. Mit
v0.5 kommt `onGameAbort` als weiterer late-bound Handler hinzu (Abbrechen-Button,
REQ-064), mit v0.6 `onHalftonesToggled` (Halbtöne-Umschalter, REQ-066), mit
v0.7 `onStatisticsToggled`/`onStatisticsBack`/`onStatisticsClearRequested`/
`onStatisticsClearConfirmed`/`onStatisticsClearCancelled` (Statistik-Ansicht, REQ-067/070) — die
Kompositionsreihenfolge selbst bleibt unverändert.

---

## 4. Wertetypen (Domäne)

### 4.1 Ton (`domain/music/note.ts`)

```ts
export type NoteName =
  'C' | 'Cis' | 'D' | 'Dis' | 'E' | 'F' | 'Fis' | 'G' | 'Gis' | 'A' | 'Ais' | 'H';
// deutsche Notennamen — fachliche Datenwerte (A-3, AA-1), KEINE Code-Sprache

export interface Note {
  readonly name: NoteName;
  readonly octave: number; // wissenschaftliche Pitch-Notation, C4 = mittleres C (OF-1)
}

export function midiNumber(note: Note): number; // (octave + 1) * 12 + semitoneIndex(name)
export function compareNotes(a: Note, b: Note): number; // Ordnung für Aufzählung/Sortierung

export const BLACK_NOTE_NAMES: ReadonlySet<NoteName>; // Cis/Dis/Fis/Gis/Ais (A-3/AA-1)
export function isBlackKey(note: Note): boolean; // Cis/Dis/Fis/Gis/Ais (A-3/AA-1) — single owner of the black-key classification
```

- **Halbtonindizes (`semitoneIndex`):** C=0, Cis=1, D=2, Dis=3, E=4, F=5,
  Fis=6, G=7, Gis=8, A=9, Ais=10, H=11. Beispiele: C4 = 60, F3 = 53, H4 = 71.
- `midiNumber` ist **abgeleitet** und wird nicht in `Note` gespeichert
  (kein doppelter Wahrheitsgehalt); sie dient Vergleich, Aufzählung und der
  Katalog-Sortierung.
- B-Vorzeichennamen (Ces, Des, Es, Ges, As, B) sind **keine eigenen Werte** —
  enharmonische Verwechslungen der Kreuz-Namen (A-3 Klärung, AA-1).
- `Note` ist ein reiner Wert (readonly, strukturelle Gleichheit genügt).
- **`isBlackKey` ist der einzige Owner der Schwarz-/Weiß-Klassifikation**
  (REQ-066, A-3/AA-1): der zentrale Kern-Filter (§7.3 S7) und die Tastatur-
  Ansicht (§9.2, „weiß" = `!isBlackKey(note)` anstelle des view-lokalen
  `WHITE_NOTE_NAMES`) nutzen dieselbe Funktion — kein doppelter Wahrheitsgehalt.

### 4.2 Tonumfang (`domain/music/pitch-range.ts`)

```ts
export interface PitchRange {
  readonly lowestNote: Note;
  readonly highestNote: Note; // Grenztöne inklusive (REQ-012 AC1)
}

export type RangeValidation =
  { outcome: 'valid' } | { outcome: 'invalid'; reason: 'lowerAboveUpper' | 'tooShort' };

export function validateRange(range: PitchRange): RangeValidation;
export function countNotes(range: PitchRange): number; // Distanz in Halbtönen + 1
export function enumerateRange(range: PitchRange): readonly Note[]; // aufsteigend, Grenztöne inklusive
export const DEFAULT_RANGE: PitchRange; // F3–F4 (REQ-035, A-12) → 13 Töne
```

- Validierung (REQ-031): `midiNumber(lowestNote) > midiNumber(highestNote)` →
  `lowerAboveUpper` (AC1); Distanz < 2 Halbtöne (identische Grenztöne,
  1 Ton) → `tooShort` (AC2, Begründung: REQ-044 AC2 verlangt Folgeton ≠ Zielton).
  Beide Gründe erhalten eigene, ursachennennende Meldungen (NFR-007).
- „Auswahl auf verfügbare Töne begrenzt“ (REQ-030 AC3) liegt **nicht** in der
  Validierung, sondern strukturell: die Auswahllisten bieten nur Manifest-Töne
  an (AA-1, DD-7). Validierung prüft den Wert, nicht den Dateibestand.
- Die Aufzählung eines Bereichs ist bei einem `PitchRange` **stets geschlossen**
  (chromatisch); Löcher entstehen erst durch Laufzeit-Ausschlüsse — diese
  behandelt der Kern als `playableNotes`-Liste (§7, DD-7).

### 4.3 Tondaten-Katalog / MP3-Manifest (Build-Zeit, `infrastructure/`)

```ts
// infrastructure/note-catalog.ts — Vertrag
export interface NoteCatalog {
  availableNotes(): readonly Note[]; // aus Build-Manifest, aufsteigend (readonly)
  filePath(note: Note): string; // BASE_URL + 'assets/Fis3.mp3' (Basis-abhängig, z. B. '/gehoerbildung/assets/Fis3.mp3')
}

// generiert (scripts/generate-note-manifest.mjs) — readonly-Daten, keine Logik:
export interface NoteManifest {
  readonly notes: readonly Note[];
}
```

- **Erzeugung (DD-9):** Build-Skript scannt `public/assets/*.mp3`, parst
  Dateinamen gegen die Konvention `^(C|Cis|D|Dis|E|F|Fis|G|Gis|A|Ais|H)[0-8]\.mp3$`
  und schreibt das Manifest (JSON, importiert als typisiertes Modul).
  Build **schlägt fehl** bei: unparsebarem Namen, doppeltem Ton
  (enharmonische Kollision, z. B. `Fis3.mp3` + `Ges3.mp3`) — das stützt die
  Verifikation OF-R2-1, sobald reale Dateien vorliegen.
- **NFR-006:** eine nachgetragene MP3 nach Konvention + Neubau = verfügbar,
  ohne Logikänderung (Manifest regeneriert sich).
- Fehlende Dateien entstehen im System nicht als „Ton“: Das Manifest listet
  nur Vorhandenes → REQ-020 AC2/REQ-030 AC3 sind auf Build-Ebene strukturell
  erfüllt; Laufzeit-Dekodierfehler sind der Ausnahmepfad (§11).
- MP3s liegen unter `public/assets/` (DD-9): stabile URLs, precachefähig durch
  den Service Worker (D2/E6), kein Hash-Import-Graph für Binärdaten. Zur
  Laufzeit baut der Katalog die URLs **Basis-abhängig**
  (`import.meta.env.BASE_URL` + `assets/…`), damit Sub-Verzeichnis-Deployments
  (z. B. `/gehoerbildung/`) korrekt auflösen.

### 4.4 Diskriminanten für Zustand/Ereignisse/Effekte (`domain/game/game-machine.ts`)

```ts
export type Feedback = 'none' | 'correct' | 'missed';

export type GameState =
  | { phase: 'idle' } // freies Spiel (REQ-047 AC1)
  | { phase: 'firstAttempt'; targetNote: Note; feedback: 'none' | 'correct' }
  | { phase: 'retry'; targetNote: Note; feedback: 'missed' }; // Invariante: retry ⇒ letzte Bewertung 'missed'
```

- Drei diskrete Zustände exakt wie architecture.md §6. Die **Erstversuch-Regel
  (A-10) steckt im Zustandstyp**: „Erstversuch ausstehend“ und „mind. ein
  Fehlversuch“ sind unterschiedliche Varianten — kein boolesches Flag (E4).
  Namens-Mapping: `Inaktiv` ↔ `idle`, „Runde — Erstversuch ausstehend“ ↔
  `firstAttempt`, „Runde — Retry“ ↔ `retry`.
- `feedback` ist Zustandsattribut (DD-4): zeigt das Ergebnis des letzten
  Versuchs rein visuell an (REQ-043 AC3) und bleibt stehen bis zum nächsten
  Versuch oder Spiel(neu)start — **keine Timer**. Die Anzeige-Texte („Getroffen!“,
  „Verfehlt …“) sind deutsche UI-Strings in `ui/texts.ts`.
- `retry` trägt `feedback: 'missed'` typisch eingeengt; die Invariante ist
  damit vom Compiler geprüft.

```ts
export type Random = () => number; // AA-4: Standard Math.random, injizierbar

export type GameEvent =
  | { kind: 'gameStarted'; notePool: readonly Note[]; referenceNote: Note | null } // Zielauswahl-Universum, ≥ 2; Referenzton als Ereigniswert (REQ-071, DD-7-Muster)
  | { kind: 'attempt'; note: Note } // jeder Tastendruck (auch im freien Spiel, DD-3) — nie mit Referenzton (H1)
  | { kind: 'keyReleased'; referenceNote: Note | null } // Loslassen des letzten Kontakts (REQ-042/REQ-065); in der Runde Zielton-Wiederholung mit Referenzton voraus (REQ-071)
  | { kind: 'gameEnded' }; // Anlass entscheidet der Kern (§7, §8)

export type CounterEvent = 'countersReset' | 'roundStarted' | 'roundCorrect';

export type GameEffect =
  | { kind: 'playNotes'; notes: readonly Note[] } // im Normalfluss einstellig (REQ-042); Zielton-Aufträge mit aktivem Referenzton zweistellig `[Referenzton, Zielton]` (REQ-071)
  | { kind: 'counters'; event: CounterEvent }
  | { kind: 'stopPlayback' }; // Stop ohne Nachfolge-Auftrag: Lösen im freien Spiel (REQ-065 AC2, D10)
```

```ts
export function reduceGameState(
  state: GameState,
  event: GameEvent,
  random: Random,
): { state: GameState; effects: readonly GameEffect[] };
```

- **Ein Übergang erzeugt höchstens einen Wiedergabe-Auftrag** (DD-5); seit dem
  **Nutzerentscheid 2026-10-31** ist jeder Tasten-Auftrag im Normalfluss
  **einstellig** (REQ-042): beim Drücken der Tastenton (allein, sofort), beim
  Loslassen einer offenen Runde der Zielton erneut (`keyReleased` →
  `[targetNote]`; nach korrektem Versuch der **neue** Zielton, REQ-044 AC2).
  Die frühere Drei-Ton-Folge `[target, attempt, next]` ist entfallen. Mit dem
  **Nutzerwunsch 2026-11-28 (REQ-071)** wird die Slot-Sequenz-Mechanik für
  Zielton-Aufträge wieder aktiv: mit aktivem Referenzton lautet der Auftrag
  `[referenceNote, targetNote]` — der Referenzton belegt den ersten Slot
  derselben Order (eine Ablöse, nie zwei Töne gleichzeitig, REQ-022); ohne
  Referenzton bleiben alle Aufträge einstellig (H2).
- `keyReleased` ändert nie den Zustand und berührt nie die Zähler: im `idle`
  (freies Spiel) entsteht genau **ein** Effekt `{ kind: 'stopPlayback' }` — das
  Lösen des letzten gehaltenen Kontakts stoppt den klingenden Tastenton, es
  ertönt kein zusätzlicher Ton (und der Referenzton ertont nicht vor
  gedrückten Tasten, H1 — REQ-065 AC2, D8/D10); in `firstAttempt`/`retry`
  genau `playNotes` mit `[referenceNote, targetNote]` bzw. `[targetNote]`
  (Zielton-Wiederholung, REQ-042 AC2, REQ-071).
- Zielton-Ziehung: gleichverteilt aus `notePool`, **ohne** den bisherigen
  `targetNote`, sofern ein vorheriger existiert (REQ-044 AC2; bei
  notePool-Größe 2 deterministisch der andere Ton). Vorbedingung
  `notePool.length ≥ 2` wird vom Kern garantiert (Guard, §7 — Spiegel von
  REQ-031 AC2/REQ-044).

### 4.5 Übergangstabelle (konkretisiert architecture.md §6)

| Von                    | Ereignis             | Nach                                                     | Effekte (in Reihenfolge)                                                                                                                                                                         |
| ---------------------- | -------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| any                    | `gameStarted`        | `firstAttempt` (Zielton gezogen, feedback `none`)        | `countersReset`, `roundStarted`, `playNotes([referenceNote?, targetNote])` — REQ-047 AC2, REQ-071 (ohne Referenzton einstellig)                                                                  |
| `idle`                 | `attempt`            | `idle`                                                   | `playNotes([note])` — freies Spiel (S1, DD-3), Zähler unverändert (REQ-047 AC1)                                                                                                                  |
| `firstAttempt`         | `attempt` = Zielton  | `firstAttempt` (neuer Zielton ≠ alt, feedback `correct`) | `roundCorrect`, `roundStarted`, `playNotes([attempt])` — Tastenton allein (REQ-042), REQ-043 AC1/REQ-044                                                                                         |
| `firstAttempt`         | `attempt` ≠ Zielton  | `retry` (Zielton unverändert, `missed`)                  | `playNotes([attempt])` — Tastenton allein (REQ-042), REQ-045, keine Zählerwirkung                                                                                                                |
| `retry`                | `attempt` = Zielton  | `firstAttempt` (neuer Zielton ≠ alt, `correct`)          | `roundStarted`, `playNotes([attempt])` — **kein** `roundCorrect` (A-10, REQ-043 AC2)                                                                                                             |
| `retry`                | `attempt` ≠ Zielton  | `retry` (`missed`)                                       | `playNotes([attempt])` — Tastenton allein, REQ-050 AC1                                                                                                                                           |
| `idle`                 | `keyReleased`        | `idle`                                                   | `stopPlayback` — das Lösen stoppt den klingenden Tastenton; kein zusätzlicher Ton (REQ-065 AC2, D8/D10)                                                                                          |
| `firstAttempt`/`retry` | `keyReleased`        | unverändert                                              | `playNotes([referenceNote?, targetNote])` — Zielton erneut (Referenzton voraus, REQ-071); Ablöse schneidet den klingenden Tastenton ab (REQ-042 AC2); kein Zustands-/Zähler-Effekt (REQ-042 AC3) |
| any                    | `gameEnded`          | `idle`                                                   | keine — Anlass entscheidet der Kern (§7/§8); der Abbruch-Stopp (REQ-064, D5) erfolgt direkt im Kern danach (S6, DD-10)                                                                           |
| `idle`/`round-*`       | ungültiger Tonumfang | unverändert                                              | keine (Kern meldet, REQ-031 AC3 — kein Maschinen-Ereignis)                                                                                                                                       |

Die Maschine als Diagramm (Effektdetails stehen in der Tabelle):

```mermaid
stateDiagram-v2
    state "idle — freies Spiel" as idle
    state "firstAttempt — Erstversuch ausstehend" as firstAttempt
    state "retry — mind. ein Fehlversuch" as retry

    [*] --> idle
    idle --> firstAttempt : gameStarted — countersReset · roundStarted · playNotes([referenceNote?, targetNote])
    idle --> idle : attempt — freies Spiel, playNotes([note])
    idle --> idle : keyReleased — stopPlayback (Tastenton verstummt, REQ-065)
    firstAttempt --> firstAttempt : attempt = targetNote — roundCorrect · roundStarted · playNotes([attempt])
    firstAttempt --> retry : attempt ≠ targetNote — playNotes([attempt])
    retry --> firstAttempt : attempt = targetNote — roundStarted, KEIN roundCorrect (A-10) · playNotes([attempt])
    retry --> retry : attempt ≠ targetNote — playNotes([attempt])
    firstAttempt --> firstAttempt : keyReleased — playNotes([referenceNote?, targetNote]) (Zielton erneut)
    retry --> retry : keyReleased — playNotes([referenceNote?, targetNote]) (Zielton erneut)
    firstAttempt --> idle : gameEnded
    retry --> idle : gameEnded
```

Tonumfang-Wechsel während Runde (REQ-032 AC2, A-11) ist **kein** eigenes
Maschinen-Ereignis: der Kern sendet `gameEnded`, bereitet den neuen Bereich
vor und löst danach `gameStarted` mit dem neuen Vorrat aus (§7 S4, DD-6) —
das neue Spiel ist damit semantisch derselbe Übergang wie ein Button-Start
(ein Owner für „Zähler-Zurücksetzen“).

Halbtöne-Umschaltung (REQ-066) ist ebenso **kein** Maschinen-Ereignis: der
Kern komponiert `gameEnded` + `gameStarted` mit dem zentral gefilterten
Vorrat (DD-7, DD-11) — wie beim Tonumfang-Wechsel. Die Maschine bleibt
konfigurationsfrei; Übergangstabelle und Diagramm oben bleiben unverändert.

Referenzton-Wechsel (REQ-071, S11) ist **ebenso kein** Maschinen-Ereignis —
die Maschine bleibt konfigurationsfrei (DD-7/DD-18): der Kern reicht den
gewählten Ton als Ereigniswert (`referenceNote`) mit jeder
zieltonerzeugenden Übergabe weiter (`gameStarted`, `keyReleased`); nur die
Zielton-Aufträge können zweistellig werden, Tasten-Aufträge (`attempt`)
bleiben immer einstellig (H1). Ohne Referenzton (H2-Standard) ist das
Verhalten identisch zum Stand vor REQ-071.

`gameStarted` ist von **jedem** Zustand aus zulässig — auch als „Neues
Spiel“ während einer Runde (REQ-047 AC3: „bis ein neues Spiel gestartet oder
der Tonumfang geändert wird“); architecture.md §6 listet den Inaktiv-Fall,
die Erweiterung auf „any“ folgt wörtlich aus REQ-047 AC2 (Zustand und
Zähler zurück, erste Runde).

---

## 5. Zähler/Statistik-Modell (`domain/counters/counters.ts`)

```ts
export interface CounterState {
  readonly total: number; // Runden (vorgegebene Zieltöne), REQ-050
  readonly correct: number; // Runden, deren ERSTER Versuch korrekt war, REQ-051 (A-10)
}

export function advanceCounters(state: CounterState, event: CounterEvent): CounterState;
export function accuracyPercentage(state: CounterState): number | null; // null ⇒ UI zeigt '—' (REQ-053 AC2)
```

- `roundStarted` → `total + 1` (genau einmal je Rundenbeginn, REQ-050
  AC1); `roundCorrect` → `correct + 1` (nur von `firstAttempt`-Treffer-
  Übergängen emittiert, A-10); `countersReset` → `{0, 0}` (nur im
  `gameStarted`-Übergang, REQ-047 AC2 / A-11).
- **Fehlversuche erzeugen kein Ereignis** — sie sind im Modell unsichtbar
  (REQ-050 AC1, A-5).
- **Invarianten** (durch Ereignis-Reihenfolge konstruiert, Dev-Assert +
  Einheitstests): `correct ≤ total` zu jedem Zwischenschritt; korrekter
  Versuch emittiert `roundCorrect` **vor** `roundStarted`, sodass die
  Invariante nie verletzt wird.
- `accuracyPercentage` = `Math.round(correct / total * 100)`, `null` bei
  `total === 0` (Neutral-Element, REQ-053 AC2). Rein abgeleitet, nicht
  gespeichert.
- **Session-only (REQ-056, präzisiert v0.7):** der Stand lebt ausschließlich im
  Kern-Speicher; für **Zähler/Spielzustand/Einstellungen** gibt es kein
  localStorage/IndexedDB/Cookie. Die ausdrückliche Ausnahme sind die
  **Statistik-Daten** (REQ-069, F5/E10) — §5.1/§5.2.

### 5.1 Statistik-Verlauf (`domain/statistics/statistics.ts`) — rein, keine I/O

```ts
export interface StatisticsDay {
  readonly dateKey: string; // „YYYY-MM-DD“ nach lokaler Zeitzone (AA-8, DD-13)
  readonly total: number; // an diesem Tag vorgegebene Zieltöne (REQ-050-Regel)
  readonly correct: number; // davon mit korrektem ERSTEN Versuch (REQ-051, A-10)
}

export type StatisticsData = {
  readonly days: ReadonlyMap<string, StatisticsDay>; // dateKey → Tageswert
};

export function localDateKey(date: Date): string; // lokale Zeitzone, NICHT UTC (AA-8)
export type StatisticsEvent = 'roundStarted' | 'roundCorrect';

export function recordStatisticsEvent(
  data: StatisticsData,
  dateKey: string,
  event: StatisticsEvent,
): StatisticsData;
export function sortDays(data: StatisticsData): readonly StatisticsDay[]; // aufsteigend nach dateKey (F3)
```

- **Basis der Werte sind die unveränderten Zählregeln** REQ-050/051 mit
  Erstversuch-Regel A-10: genau die `roundStarted`/`roundCorrect`-Ereignisse,
  die den Sitzungszähler erhöhen, erhöhen auch den Tageswert (F2, F6) — die
  Statistik ist eine **Projektion derselben Maschinen-Effekte**, keine zweite
  Zähllogik.
- `recordStatisticsEvent` spiegelt die **dieselben Ereignisse** wie
  `advanceCounters` (`roundStarted` ⇒ `total + 1`, `roundCorrect` ⇒
  `correct + 1` — kein Doppelt-Zählen des Totals) und gibt einen **neuen** Wert zurück (unveränderlich,
  wie `advanceCounters`); freies Spiel erzeugt kein `roundStarted`/`roundCorrect`
  und schreibt daher nichts (REQ-069 AC1, F6).
- **Fenster (G3, DD-17):** `pruneToWindow` entfernt alle Tage vor dem
  30-Tage-Fenster (inklusive heutigem Tag); angewendet beim Laden (S5, auf
  den Sitzungszustand) und vor jedem Schreiben (S8, auf Sitzungszustand UND
  Speicher) — die Anzeige (REQ-068) ist stets fensterkonform; der
  Speicherbestand spätestens beim nächsten Speichern (REQ-069 AC1:
  „beim Speichern entfernt“).
- **Wochenaggregation (G2, DD-16):** `aggregateWeeks` fasst die aufsteigenden
  Tageswerte je ISO-8601-Kalenderwoche zusammen (`weekKeyOfDateKey` →
  „YYYY-Www“ im Wochen-Jahr — Jahresrandtage gehören zur richtigen KW,
  z. B. 2027-01-01 → 2026-W53); Wochen ohne Daten entstehen nicht.
- **sortDays** sortiert aufsteigend; die Kappung auf 30 Tage übernimmt
  `pruneToWindow` (G3 — die frühere „unbegrenzte Historie“ ist durch den
  Nutzerentscheid ersetzt).
- `localDateKey` formatiert Jahr/Monat/Tag **lokal** (nicht UTC — der Tag
  wechselt um Mitternacht Ortszeit, DD-13); die Uhr wird im Kern injiziert
  (AA-8), damit Tests die Tagesgrenze deterministisch setzen können.
- **Validierung beim Laden** (auch Aufgabe des Speicher-Adapters, §5.2):
  unbekannte/fehlerhafte Datums-Schlüssel und keine-Zahlen-Werte werden
  ignoriert; negative bzw. unmögliche Werte (`correct > total`) werden
  geklemmt — ein beschädigter Bestand wird nie angezeigt, sondern behandelt,
  als wäre er leer bzw. um die defekten Einträge reduziert (DD-12).

### 5.2 Statistik-Speicher (`core/types.ts`-Vertrag, `infrastructure/statistics-storage.ts`)

```ts
export interface StatisticsStore {
  load(): StatisticsLoadResult; // { kind: 'ok', data } | { kind: 'error' }
  save(data: StatisticsData): StatisticsSaveResult; // { kind: 'ok' } | { kind: 'error' }
  clear(): StatisticsSaveResult; // REQ-070: dauerhaft leeren
}

export type StatisticsLoadResult =
  { readonly kind: 'ok'; readonly data: StatisticsData } | { readonly kind: 'error' };
export type StatisticsSaveResult = { readonly kind: 'ok' } | { readonly kind: 'error' };
```

- **`LocalStatisticsStore`** (`statistics-storage.ts`) implementiert den
  Vertrag über `localStorage` (F5, E10) und ist die **einzige Stelle**, die
  localStorage kennt; das `Storage`-Objekt wird injiziert (Konstruktor —
  testbar ohne echten Browser-Speicher).
- **Schema `version: 1`** (DD-12): gespeichert wird unter dem Schlüssel
  `gehoerbildung.statistik.v1` (Schema-Version im Key-Namensraum) als JSON
  `{ version: 1, days: { [dateKey]: { total, correct } } }`.
- **Migrations-/Reparatur-Strategie (DD-12):** fehlender Bestand ⇒ leer;
  fremde `version`/beschädigtes JSON/unpassende Felder ⇒ `load()` liefert
  `ok` mit **leerem** Bestand — beim nächsten `save()` wird der Speicher
  vollständig überschrieben (kein best-effort-Mergen in alte Schemata).
- **Fehler als Resultat, kein Throw:** alle localStorage-Zugriffe stehen in
  try/catch (Quota-Überschreitung, privater Modus, deaktivierter Speicher);
  `error`-Resultate werden vom Kern verarbeitet (REQ-069 AC4 — Spiel läuft
  weiter, Meldung `statisticsSaveFailed`, max. 1×/Sitzung, DD-15).
- **Kein Caching-Vertrag:** `save` schreibt immer den **vollständigen**
  Bestand (kleiner Datenumfang, Tabelle pro Tag) — der Kern hält die
  Wahrheit im Speicher des SessionState.
- **Boot-Guard in der Kompositionswurzel (DD-15-Erweiterung, Review 2026-11-01):**
  schon der **Zugriff** auf `window.localStorage` kann in Browsern mit
  vollständig gesperrtem Storage werfen (SecurityError beim Getter) — `main.ts`
  holt den Store daher in try/catch und fällt auf den
  `InMemoryStatisticsStore` zurück; der Rückfall wird nach dem Sitzungsstart
  **einmal gemeldet** (`statisticsSaveFailed`, REQ-069 AC4/NFR-007 — die
  Historie überdauert in dieser Sitzung kein Neuladen), das Spiel läuft
  weiter; `main.ts` wird damit bewusst NICHT zum zweiten localStorage-**Nutzer**
  — es konstruiert nur.

---

## 6. Audio-Engine

### 6.1 Vertrag (`core/types.ts`) — Implementierung in `infrastructure/audio-engine.ts`

```ts
export interface AudioEngine {
  prepareRange(range: PitchRange): Promise<RangePreparation>; // Vor-Dekodierung des Bereichs
  playNotes(notes: readonly Note[]): void; // EIN Auftrag; bricht laufende Wiedergabe sofort ab (Ablöse)
  stopPlayback(): void; // ohne Nachfolge-Auftrag (Tonumfang-Wechsel, Abbruch REQ-064, Lösen im freien Spiel REQ-065)
  unlock(): void; // AudioContext-Resume — synchron in der Nutzergeste aufrufen
  onNoteError(handler: (note: Note) => void): void; // Lad-/Dekodierfehler je Ton (REQ-020 AC2)
  setSoundSource(sourceId: string | null): void; // Tonquelle wechseln (REQ-072, DD-19): null = gebündelte Töne, sonst Soundfont-Instrument
  onSoundSourceError(handler: () => void): void; // Quell-Ausfall (REQ-072 AC4) — einmal je Quelle
}

export interface NoteBufferLoader {
  // Ton-Datenbeschaffung hinter der Engine (REQ-072, DD-19); der AudioContext
  // wird je Aufruf übergeben — die Engine besitzt die Kontext-Lebenslinie (§6.4)
  loadBuffer(note: Note, context: AudioContext): Promise<AudioBuffer>;
}

export interface RangePreparation {
  readonly range: PitchRange;
  readonly failedNotes: readonly Note[]; // im Vollmodus entdeckte Defekte; Lazy-Modus: leer (§6.3)
}
```

- Ein Auftragstyp `playNotes` statt `playNote` + `playSequence` (DD-5):
  ein einziger Kündigungs-/Warteschlangenpfad; freies Spiel ist `[note]`.
- `playNotes([])` ist defensiv wie `stopPlayback()` (im Normalfluss nie
  erzeugt).

### 6.2 Wiedergabemodell: Ablöse + Slot-Sequenz (REQ-022, REQ-042)

- **Ablöse (Interrupt):** ein neuer Auftrag stoppt die laufende Kette
  **sofort** (Fade ≈ 15 ms, `INTERRUPT_FADE_SECONDS`, gegen Klicken) und
  startet **sofort** — kein eingefügter Abstand (REQ-022 AC1/AC2). Gilt für
  freies Spiel, Spielstart, jeden neuen Versuch während laufender Wiedergabe
  (AA-2) **und für die Zielton-Wiederholung beim Loslassen** (REQ-042:
  die Ablöse schneidet einen noch klingenden Tastenton ab). Der Stop beim
  Lösen im freien Spiel (`stopPlayback`-Effekt, REQ-065 AC2/D10) und beim
  Spiel-Abbruch (REQ-064, D5) nutzt dieselbe Interrupt-Mechanik und überholt
  noch wartende (u. U. erst dekodierende) Aufträge (D8) — ein Druck mit
  unmittelbarem Lösen erzeugt keinen nachstartenden Ton.
- **Slot-Sequenz (innerhalb eines Auftrags):** Ton i erhält ein festes
  Zeitfenster von `SEQUENCE_GAP_SECONDS` (DD-1, 0,4 s), geplant über
  `AudioContext`-Zeit (samplegenau): Slot i+1 wird beim Beginn von Slot i auf
  `start(i) + SEQUENCE_GAP_SECONDS` geplant; gleichzeitig wird Quelle i mit
  ~40 ms Fade-out (`SLOT_FADE_SECONDS`) exakt auf den Beginn von Slot i+1
  ausgetaktet. Ergebnis: **nie zwei Töne gleichzeitig hörbar** (REQ-022 AC3,
  strikt — auch keine Ausklang-Überlappung), Tempo unabhängig von
  Dateilängen. **Seit dem Nutzerentscheid 2026-10-31 liegt diese Mechanik im
  Normalfluss brach:** alle Maschinen-Aufträge sind einstimmig (Tastenton beim
  Drücken, Zielton beim Loslassen, REQ-042); die Slot-Unterstützung bleibt als
  Engine-Infrastruktur erhalten (Auftragsform `playNotes(notes)` unverändert).
- **Hold bei undekodiertem Ton:** ist der Puffer eines Slots noch nicht bereit,
  hält die Kette an dem Slot; der Ton startet bei Dekodierabschluss
  („play-when-ready"), die Folgeslots folgen mit `SEQUENCE_GAP_SECONDS` ab dem
  tatsächlichen Beginn. Betrifft nur den Startzeitraum bzw. Lazy-Modus.
- **Dekodierfehler im Auftrag:** `onNoteError(note)` feuert, der Ton entfällt
  aus der Kette, die Rest-Kette läuft weiter (einzelner Zielton ⇒ Kette endet).
- **Puffer-Cache:** `Map<Note, AudioBuffer>` pro Ton; kein Eviction;
  Bereichswechsel dekodiert nur neue Töne (architecture.md §7). Begründung DD-2.

Drücken/Loslassen-Fluss während einer offenen Runde (Nutzerentscheid
2026-10-31, REQ-042) und Abbruch durch einen weiteren Versuch:

```mermaid
sequenceDiagram
    participant U as Nutzer
    participant C as AppCore
    participant M as GameMachine
    participant E as AudioEngine
    U->>C: Tastendruck — Versuch (Bewertung/Zähler beim Drücken)
    C->>M: attempt(note)
    M-->>C: neuer Zustand + Effekte (max. ein Auftrag)
    C->>E: playNotes([note]) — NUR der Tastenton, sofort (Ablöse)
    Note over U,E: Drücken: Tastenton-Priorität (REQ-042 AC1); Bewertung rein visuell (REQ-043 AC3)
    U->>C: Loslassen des letzten gehaltenen Kontakts
    C->>M: keyReleased
    M-->>C: Zustand unverändert + Effekt [targetNote] (nur bei offener Runde)
    C->>E: playNotes([targetNote]) — Zielton erneut; Ablöse schneidet den Tastenton ab
    Note over U,E: Loslassen: Zielton-Wiederholung (REQ-042 AC2); im freien Spiel stoppt stattdessen stopPlayback den klingenden Tastenton (REQ-065 AC2, D10)
    alt weiterer Tastendruck während laufender Wiedergabe (AA-2)
        U->>C: Tastendruck — neuer Versuch
        C->>E: playNotes([neuer Tastenton]) — Ablöse: laufende Wiedergabe sofort abgebrochen
    end
```

Nach einem **korrekten** Versuch endet die Runde und die Maschine zieht den
nächsten Zielton (≠ vorheriger, REQ-044 AC2); das Loslassen repliziert dann
bereits den **neuen** Zielton (`keyReleased` → `[nextTargetNote]`).

### 6.3 Vor-Dekodierung und Lazy-Modus (OF-A-4 → DD-2)

- `prepareRange` dekodiert im **Vollmodus** (Bereich ≤ `LAZY_DECODE_THRESHOLD`
  = 24 Töne) alle Töne und resolved mit `failedNotes`. Im **Lazy-Modus**
  (> 24 Töne) startet es nur die Hintergrund-Serie (sequenziell, je ein Ton,
  aufsteigend) und resolved sofort; Fehler surfen dann ausschließlich über
  `onNoteError`.
- Trade-off im Lazy-Modus (dokumentiert): der **erste** Druck eines noch
  undekodierten Tons kann ~100–300 ms Latenz haben (Fetch aus Bundle-Cache +
  Dekodierung); danach ist der Ton aufgewärmt. Vollmodus hält NFR-002 für
  jeden Ton von Anfang an.
- Der ≥-2-Guard für `playableNotes` ist im Vollmodus anhand
  `failedNotes` verifizierbar; im Lazy-Modus basiert er nur auf
  Manifest-Verfügbarkeit (akzeptierte Asymmetrie, Defekte sind Ausnahmen).

### 6.4 Unlock-Handling (Mobile) und Unterbrechungen

- Der `AudioContext` wird beim ersten Bedarf erstellt (erster
  `prepareRange`-Aufruf beim Sitzungsstart; Startzustand `suspended`).
  Dekodierung funktioniert auch bei `suspended`.
- `unlock()` = `resume()`; der Kern ruft es **synchron am Anfang** jedes
  Nutzergeste-Handlers auf (`onKeyPress`, `onGameStart` — beides echte
  Gesten; iOS-Anforderung „Resume innerhalb der Geste“).
- **iOS/WebKit-Aktivierungsereignisse (Deployment-Fix 2026-11-01):** WebKit
  erkennt `pointerdown` **nicht** zuverlässig als Aktivierungsereignis für
  Audio (anders als Chromium); die Engine hört daher selbst auf
  Dokument-Ebene auf `pointerup`, `touchend` und `click` und ruft dort
  `unlock()` auf (idempotent — läuft der Context bereits, kehrt der Aufruf
  sofort zurück).
- **Deterministische Kontext-Ersetzung in der Geste (iOS-Fix 2026-11-01):**
  der beim Sitzungsstart (erster `prepareRange`) außerhalb einer Geste
  erstellte `AudioContext` wird beim **ersten** `unlock()` synchron innerhalb
  dieser Geste durch einen neuen ersetzt — unabhängig davon, ob ein
  `resume()` erfolgreich erscheint. Hintergrund: iOS-WebKit kann einen
  vor-Geste-Context nach erfolgreichem Resume als `running` melden und ihn
  dennoch stumm halten; zuverlässig entriegelt ist nur ein Context, der in
  der Geste erzeugt wird (in-Geste-Erstellung startet auf iOS entriegelt).
  Der Puffer-Cache bleibt nutzbar (ein `AudioBuffer` ist nicht
  kontextgebunden); der alte Kontext wird **nicht geschlossen**, damit noch
  laufende `decodeAudioData`-Aufrufe dort vollständig abschließen können —
  er ist stumm (hat nie Wiedergabe ausgeführt) und wird nur fallengelassen.
  Scheitert danach ein `resume()`-Versuch oder erreicht
  nicht `running` (z. B. iOS `interrupted`), markiert die Engine den Kontext
  erneut für die Ersetzung beim nächsten `unlock()`.

### 6.5 Tonquellen-Wechsel (REQ-072, DD-19)

- Die Engine hält die Tondaten-Beschaffung hinter einem austauschbaren
  `NoteBufferLoader` (DD-19): Standard ist der **Katalog-Loader** (gebündelte
  MP3s über den `NoteCatalog`, REQ-020/021); ein Wechsel auf ein Soundfont-
  Instrument setzt einen **Soundfont-Loader** (`infrastructure/soundfont-
loader.ts`, Collection `MusyngKite` des CDN `gleitz/midi-js-soundfonts` —
  die Basis-URL ist Kompositionswurzel-Konfiguration).
- **Soundfont-Format:** die Instrument-Skripte (`<instrument>-mp3.js`) sind
  JSON-nahe Objekt-Literale (`MIDI.Soundfont.<instrument> = { … }`, Kopfzeilen
  - Schluss-Komma) — der Parser schneidet per Marker, repariert das
    Schluss-Komma und JSON-parst **ohne Skript-Ausführung** (CSP-sicher); die
    Tasten (`A0`…`C8`, Schwarztasten mit b-Vorzeichnung `Db/Eb/Gb/Ab/Bb`) werden
    über die MIDI-Nummer adressiert — die deutsche Kreuz-Schreibweise des
    Domain-Modells (A-3) wird eins-zu-eins abgebildet (Ais4 → `Bb4`).
- **Dekodierung:** der base64-Data-URI je Ton wird per `fetch` (Data-URI) und
  `decodeAudioData` in einen `AudioBuffer` überführt; Puffer-Cache und
  Fehlermarken sind **quellenbezogen** — `setSoundSource` leert beide
  (Rehabilitation, REQ-072 AC3). Läuft die Dekodierung asynchron, spielt der
  play-when-ready-Pfad (§6.2) den Ton, sobald er bereit ist.
- **Quell-Ausfall (REQ-072 AC4):** ein Load-, HTTP- oder Parse-Fehler des
  Soundfont-Skripts wirft `SoundfontUnavailableError`; die Engine meldet ihn
  **einmal je Quelle** (Latch, Reset je Quellwechsel) über
  `onSoundSourceError` — der Kern zeigt `soundfontUnavailable` (NFR-007) und
  unterdrückt in diesem Zustand die je-Ton-Meldungen, ohne die
  Vorrats-Ausschlüsse zu ändern. Einzelne fehlende Töne (Keyrange A0–C8)
  bleiben je-Ton-Fehler (REQ-020 AC2).
- Der skriptseitige Fail-fast spiegelt die REQ-020-Regel (keine wiederholten
  Versuche für defekte Daten): ein fehlgeschlagener Skript-Load wird gecacht —
  jede weitere Tonanfrage scheitert sofort mit derselben Quelle.
- Tab-Wechsel/Unterbrechung (Anruf, iOS `interrupted`): die Kontext-Zeit friert
  bei `suspended`, geplante Slots bleiben relativ gültig; bei Rückkehr in den
  Vordergrund versucht die Engine best-effort `resume()`; scheitert es, stellt
  der nächste Nutzergeste-Aufruf (`unlock()` in jedem Handler) die Wiedergabe
  wieder her; geplante Aufträge gehen dabei nicht verloren.

---

## 7. App-Kern (`core/app-core.ts`) — Sitzungszustand und Orchestrierung

### 7.1 Sitzungszustand (genau ein Owner je Feld)

```ts
export interface SessionState {
  readonly range: PitchRange; // Owner: Kern — letzte GÜLTIGE Einstellung (REQ-031 AC3)
  readonly game: GameState; // Owner: GameMachine (unverändert übernommen)
  readonly counters: CounterState; // Owner: Counter-Modul (Effekte der Maschine anwenden)
  readonly playableNotes: readonly Note[]; // Owner: Kern — enumerateRange(range) ∩ verifiziert verfügbar
  readonly labelsVisible: boolean; // Owner: Kern — Anzeigezustand (REQ-062/063), nicht persistiert
  readonly halftonesIncluded: boolean; // Owner: Kern — Halbtöne (schwarze Tasten) einbezogen (REQ-066); Standard true, nicht persistiert (REQ-056)
  readonly referenceNote: Note | null; // Owner: Kern — Referenzton vor dem Zielton (REQ-071); Standard null = „Kein Referenzton" (H2), nicht persistiert (REQ-056); Rückfall null bei Spielbarkeitsverlust (H3)
  readonly soundSourceId: string | null; // Owner: Kern — Klangquelle (REQ-072); Standard null = gebündelte Töne, sonst Soundfont-Instrument-Id; nicht persistiert (REQ-056)
  readonly startPending: boolean; // Owner: Kern — Neustart wartet auf Bereichsvorbereitung (DD-6); Abbrechen verwirft ihn (REQ-064, S6)
  readonly statisticsVisible: boolean; // Owner: Kern — Statistik-Ansicht statt Hauptansicht (REQ-067, E11); Standard false; kein Maschinen-Zustand (S9)
  readonly statisticsClearPending: boolean; // Owner: Kern — Inline-Bestätigung des Löschen-Knopfs offen (REQ-070 AC1, DD-14); Standard false
  readonly statistics: StatisticsData; // Owner: Kern — Tagesbestand aus dem Speicher (REQ-069); Owner-Feld §5.1
}
```

Alle Felder werden pro Ereignis **unveränderlich neu** aufgebaut (kein
In-Place-Mutieren); abgeleitete Anzeigen (Quote, Button-Label, Feedback-Zeile)
werden nur beim Rendern berechnet, nicht gespeichert.

### 7.2 Verträge (DI-Grenzen, DOM-frei testbar)

```ts
export type MessageKey =
  | 'rangeReversed'
  | 'rangeTooShort' // REQ-031 AC1/AC2 (NFR-007)
  | 'noteUnavailable' // REQ-020 AC2
  | 'gameAbortedTargetUnavailable' // NFR-007 (Ausnahme, §11)
  | 'tooFewPlayableNotes' // Guard-Fall (§11)
  | 'statisticsSaveFailed'; // REQ-069 AC4 — Speicher-/Lesefehler (DD-15, max. 1×/Sitzung)
  | 'soundfontUnavailable'; // REQ-072 AC4 — Soundfont-Quelle nicht ladbar (einmal je Quellwechsel)

export interface AppView {
  renderHeader(session: SessionState): void; // Zähler/Quote/Feedback/Start-Button-Label/Abbruch-Button-Zustand (jedes Ereignis)
  renderKeyboard(session: SessionState): void; // nur bei strukturellen Änderungen (Tonumfang,
  // Beschriftung, Verfügbarkeit) — DOM-Stabilität
  renderStatistics(session: SessionState): void; // Statistik-Ansicht: Balkendiagramm/Rückkehr-/Löschen-Knopf (REQ-067/068/070)
  showMessage(key: MessageKey, note?: Note): void; // Rolle 'alert'; Text aus ui/texts.ts
}

export interface AppCore {
  startSession(): void; // Fluss S5 (§7.3)
  onKeyPress(note: Note): void;
  onKeyRelease(): void; // Loslassen des letzten Kontakts: Zielton erneut bei offener Runde (REQ-042), Stopp im freien Spiel (REQ-065)
  onGameStart(): void;
  onGameAbort(): void; // Abbrechen-Button: zurück ins freie Spiel (REQ-064, §7.3 S6)
  onRangeSelected(range: PitchRange): void;
  onLabelsToggled(): void;
  onHalftonesToggled(): void; // Halbtöne-Umschalter (REQ-066, §7.3 S7); flip pattern like onLabelsToggled
  onReferenceSelected(note: Note | null): void; // Referenzton-Select (REQ-071, §7.3 S11); reines Sitzungsfeld, kein Maschinen-Ereignis
  onSoundSourceSelected(sourceId: string | null): void; // Klang-Select (REQ-072, §7.3 S12, DD-19); Muster onRangeSelected ohne Validierung
  onStatisticsToggled(): void; // Statistik-Knopf: Hauptansicht ⇄ Statistik-Ansicht (REQ-067, §7.3 S9)
  onStatisticsBack(): void; // Rückkehr-Knopf der Statistik-Ansicht (REQ-067 AC1, S9)
  onStatisticsClearRequested(): void; // Löschen-Knopf: Inline-Bestätigung anzeigen (REQ-070 AC1, S10)
  onStatisticsClearConfirmed(): void; // Bestätigen: Speicher leeren → Leeransicht (REQ-070 AC2/AC3, S10)
  onStatisticsClearCancelled(): void; // Abbrechen der Inline-Bestätigung: nichts löschen (REQ-070 AC1, §11 Fall 17)
}
```

- `AppCoreDependencies` (Konstruktor-Injektion) erhalten mit v0.7 zwei neue
  Abhängigkeiten: `statisticsStore: StatisticsStore` (§5.2) und
  `clock: () => Date` (AA-8/DD-13 — Standardimplementierung `() => new Date()`,
  Tests injizieren eine `FakeClock`).

- Views erhalten die Handler als injizierte Callbacks und kennen außer den
  Typen aus `core/types.ts` nichts — die UI bleibt austauschbar (architecture
  §3/§4) und der Kern in Unit-Tests mit Fake-View DOM-frei prüfbar.
- **Halbtöne-Umschalter (`onHalftonesToggled`, REQ-066, AC1–AC5):** Checkbox
  im Steuerungsbereich neben den Tonumfang-Selects, Standard eingeschaltet,
  nicht persistiert (AC1, E1); zentrale Pool-Filterung im Kern (AC2, E2);
  Schwarztasten bleiben dargestellt, sind aber deaktiviert — bewusst
  verschieden von „nicht verfügbar“ (AC3, E3, §9.2); Umschalten bei offener
  Runde beendet das Spiel und startet ein neues mit dem gefilterten Vorrat,
  laufende Wiedergabe stoppt, im freien Spiel nur Anpassung (AC4, E4);
  < 2 spielbare Töne ⇒ Start-Schutz (AC5, E5). Der `MessageKey`-Katalog
  bleibt unverändert — der AC5-Fall wiederverwendet `tooFewPlayableNotes`.
- **Referenzton-Select (`onReferenceSelected`, REQ-071, H1–H3):** Select im
  Steuerungsbereich neben den Tonumfang-Selects mit der Option
  „Kein Referenzton" (`null`) und den Katalog-Tönen; Standard „Kein
  Referenzton", nicht persistiert (AC1, H2). Reines Sitzungsfeld-Update —
  **kein** Maschinen-Ereignis, kein Zähler-/Spiel-Einfluss, kein Stopp und
  kein `unlock()` (AC4); identische Auswahl ist ein No-op. Optionen außerhalb
  des spielbaren Vorrats sind deaktiviert (AC3, Muster REQ-066 AC3, §9.1);
  der Kern weist solche Auswahlen defensiv ab. Verliert der gewählte Ton den
  Vorrat (Bereichswechsel S4, Halbtöne-Abwahl S7, Dateifehler
  `handleNoteError`/Vorbereitungsabschluss), fällt die Einstellung auf `null`
  zurück (AC5, H3); nach jedem Vorbereitungsabschluss re-synchronisiert der
  Header das Select (DD-4).
- **Texttrennung:** der Kern nennt nur `MessageKey`; die deutsche
  Formulierung liegt zentral in `ui/texts.ts` (REQ-060, NFR-007, architecture
  §9 „ein Ort im Code“).
- **Statistik-Orchestrierung (REQ-067–070, §7.3 S8–S10):** der Kern hält die
  Tageswerte als `SessionState.statistics` (§5.1) und nutzt den
  `StatisticsStore`-Vertrag (§5.2). Öffnen/Schließen der Ansicht ist eine reine
  `statisticsVisible`-Umschaltung — **kein** Maschinen-Ereignis, kein
  Zähler-/Spiel-Einfluss (Session-Invarianz, REQ-067 AC2). Das Schreiben
  erfolgt unmittelbar nach jeder Zähler-Änderung (S8, F6); das Löschen läuft
  über Inline-Bestätigung (S10, DD-14); Speicher-/Lesefehler erzeugen
  `statisticsSaveFailed` (DD-15, max. 1×/Sitzung) und stören Spiel/Zähler
  nicht (REQ-069 AC4).
- **Klassen-Implementierungen (Nutzeranforderung 2026-10-31, design v0.3):**
  Alle vier Verträge werden durch Klassen implementiert — `WebAudioEngine`
  (infrastructure/audio-engine.ts), `NoteCatalog` (infrastructure/note-catalog.ts),
  `AppView` (ui/app-view.ts, mit den Teil-View-Klassen `KeyboardView`,
  `ControlsView`, `StatusView` und schmalen, gleichdateiigen Interfaces) und
  `AppCore` (core/app-core.ts). Abhängigkeiten per Konstruktor-Injektion;
  State ist privat (public nur die Vertragsmethoden). Die Domäne (§4) bleibt
  bewusst rein funktional: Reducer und Werttyp-Helfer sind keine Instanz-
  Kandidaten (Testbarkeit ohne Instanz, DD-„einfachstes Design“).

### 7.3 Kern-Flüsse (S1–S7 analog architecture.md §5, konkretisiert)

**Effektausführung (E7):** nach jedem Maschinen-Schritt werden die Effekte **in
Reihenfolge** ausgeführt (`playNotes` → Engine; `counters`-Ereignisse →
`advanceCounters` **und** Statistik-Schreiben S8); danach genau **ein**
`renderHeader`-Aufruf (Zwischenstände
wie „Zähler kurz 0/0“ erscheinen nie im DOM). Der Ereignisfluss:

```mermaid
flowchart LR
    IN["UI-Ereignis: onKeyPress · onKeyRelease · onGameStart · onGameAbort · onRangeSelected · onLabelsToggled · onHalftonesToggled · onStatisticsToggled · onStatisticsBack · onStatisticsClearRequested · onStatisticsClearConfirmed · onStatisticsClearCancelled"] --> CORE["AppCore"]
    CORE -->|"reduceGameState(state, event, random)"| MACHINE["GameMachine"]
    MACHINE -->|"neues GameState + GameEffect-Liste"| CORE
    CORE -->|"playNotes · stopPlayback"| ENGINE["AudioEngine"]
    CORE -->|"advanceCounters"| COUNTERS["CounterState"]
    CORE -->|"recordStatisticsEvent + save (S8)"| STATS["StatisticsStore"]
    CORE -->|"renderHeader · renderKeyboard · renderStatistics · showMessage"| VIEW["AppView"]
```

- **S5 — Sitzungsstart:** `DEFAULT_RANGE` (F3–F4), Zähler `{0,0}`,
  Spiel `idle`, `playableNotes` zunächst leer, `startPending = false`,
  `statisticsVisible = false`; Statistik-Bestand laden
  (`statisticsStore.load()` — Fehler ⇒ als leer behandeln + Meldung
  `statisticsSaveFailed` einplanen, DD-15); `renderHeader`/`renderKeyboard`;
  `prepareRange(F3–F4)` → Resolve:
  `playableNotes = enumerateRange(range)` ohne `failedNotes`, `failedNotes`
  → Meldung + Taste sperren (REQ-020 AC2). Standardbereich = 13 Töne =
  Vollmodus.
- **S1 — Halten und Loslassen im freien Spiel (DD-3: läuft über die Maschine):**
  `unlock()`; Ton nicht in `playableNotes` → `showMessage('noteUnavailable')`,
  **kein** stummes Spiel (REQ-020 AC2); sonst
  `reduceGameState(game, { kind: 'attempt', note }, random)` → Effekte
  ausführen → render: `playNotes([note])` mit Ablöse; der Ton klingt, solange
  die Taste gehalten wird (REQ-065 AC1); sind mehrere Tasten gehalten, klingt
  der **zuletzt gedrückte** Ton (monophone Ablöse, D7). Das **Loslassen** des
  letzten gehaltenen Kontakts (View-Erkennung §9.3) → `onKeyRelease` →
  `keyReleased` → im `idle` genau ein `stopPlayback`-Effekt: der Ton verstummt
  sofort, es ertönt kein zusätzlicher Ton (REQ-065 AC2, D8/D10); ein Druck mit
  unmittelbarem Lösen erzeugt keinen nachstartenden Ton, weil der Stop noch
  dekodierende Druck-Aufträge überholt (REQ-065 AC3, D8).
- **S2 — Spielstart-Button:** `unlock()`; wenn eine Bereichsvorbereitung
  noch läuft (`preparationRunId` noch nicht abgeschlossen, §8) oder
  `startPending` bereits gesetzt ist → `startPending = true`
  (kein verlorener Klick; der Start feuert nach Vorbereitungsabschluss,
  §11 Fall 7); sonst Guard `playableNotes.length ≥ 2`, sonst Meldung
  `tooFewPlayableNotes`; sonst `gameStarted { notePool: playableNotes }`
  → Effekte (`countersReset`, `roundStarted`, `playNotes([targetNote])`).
  Der Zielton wird **nicht** hervorgehoben (REQ-040 AC2 — strukturell: es
  existiert im Code keine Hervorhebungslogik).
- **S3 — Versuch während Runde:** wie S1; der Tastenton spielt **allein und
  sofort** (einstelliger Auftrag `[attempt]`, Ablöse bricht die laufende
  Wiedergabe ab — REQ-042 AC1, Nutzerentscheid 2026-10-31); Bewertung und
  Zähler geschehen vollständig beim Drücken. Beim **Loslassen des letzten
  gehaltenen Kontakts** (View-Erkennung, §9.3) → `onKeyRelease` →
  `keyReleased` → `playNotes([targetNote])`: der Zielton ertönt erneut; nach
  korrektem Versuch bereits der **neue** Zielton der Folgerunde (REQ-044 AC2).
  Das Loslassen ändert Zustand/Zähler nicht (REQ-042 AC3). Im freien Spiel
  (keine offene Runde) stoppt dasselbe Ereignis stattdessen den klingenden
  Tastenton (`stopPlayback`-Effekt, siehe S1) — D9 hält das Rundenverhalten
  unverändert.
- **S4 — Tonumfang-Wechsel** (REQ-030/031/032, A-11):
  1. `validateRange` → `invalid`: Meldung (`rangeReversed` /
     `rangeTooShort`), **keine Änderung** — alte Einstellung bleibt wirksam
     (REQ-031 AC3), Spiel läuft unberührt weiter.
     → `valid` und **identisch** zum aktuellen: No-op (kein „Wechsel“, kein
     Neustart).
  2. `valid` und neu — synchron: `range` neu; falls Spiel aktiv →
     `gameEnded` (Spielzustand → `idle`); **sofort** `renderKeyboard`
     (REQ-032 AC1, REQ-012 AC3, ohne Neuladen); `stopPlayback()`;
     `startPending = true` falls ein Spiel aktiv war (A-11: es beginnt ein
     neues Spiel).
  3. `prepareRange(neu)` → Resolve (Stale-Schutz, §8): `playableNotes`
     neu, `failedNotes` → Meldung; wenn `startPending` →
     `gameStarted { notePool: playableNotes }` (neues Spiel; Zähler-
     Zurücksetzen gebunden an diesen Übergang, DD-6) → `startPending =
false`; render.

Ablauf eines Tonumfang-Wechsels (S4):

```mermaid
sequenceDiagram
    participant U as Nutzer — Steuerung
    participant C as AppCore
    participant D as Domäne — validateRange
    participant E as AudioEngine
    U->>C: onRangeSelected(range)
    C->>D: validateRange(range)
    alt invalid
        C->>U: showMessage — rangeReversed / rangeTooShort
        Note over C: alte Einstellung bleibt wirksam (REQ-031 AC3)
    else valid und neu
        C->>C: range neu setzen; falls Spiel aktiv: reduceGameState(gameEnded)
        C->>U: renderKeyboard sofort (REQ-032 AC1)
        C->>E: stopPlayback
        C->>E: prepareRange(range) — asynchron
        E-->>C: RangePreparation mit failedNotes
        C->>C: playableNotes = enumerateRange(range) ohne failedNotes
        opt startPending
            C->>C: reduceGameState(gameStarted mit notePool = playableNotes)
            C->>E: playNotes([targetNote])
        end
    end
```

- **S6 — Spiel abbrechen (REQ-064, D1–D6):** `onGameAbort()`; Guard: im
  `idle` ohne ausstehenden Start → **defensiver No-op** (kein Dispatch, kein
  Stopp). Sonst: `startPending = false` **vor** dem Dispatch setzen (damit
  der einzelne `renderHeader`-Aufruf innerhalb des Dispatchs den verworfenen
  Start bereits reflektiert, DD-4) →
  `reduceGameState(game, { kind: 'gameEnded' }, random)` → Zustand `idle`,
  **keine Maschinen-Effekte** (das Runden-/Versuchs-Feedback wird durch die
  Rückkehr ins freie Spiel gelöscht, AC6) → danach **direkt**
  `engine.stopPlayback()` (D5): die laufende Wiedergabe stoppt sofort mit
  Interrupt-Fade, ein noch dekodierender Druck-Auftrag wird überholt (D8).
  Der Stopp ist bewusst **kein** Maschinen-Effekt und es erfolgt **kein**
  `unlock()` — ein Abbruch ist keine Audio-Geste und startet nichts
  (Begründung: DD-10). Zähler bleiben unverändert (D3, AC5), es beginnt
  keine automatische neue Runde (AC3), kein Bestätigungsdialog (AC7); ein
  ausstehender Start ist verworfen — danach startet kein verzögerter
  Spielstart mehr (D4/D6, AC8). Danach gilt das freie Spiel gemäß S1.

- **S7 — Halbtöne-Einbezug umschalten (REQ-066, E2–E4):** `onHalftonesToggled()`;
  Bindung der Einzelschritte:

  ```
  onHalftonesToggled():
    engine.unlock()                                   // checkbox click is a user gesture (like onRangeSelected)
    halftonesIncluded umschalten (SessionState)
    if Runde offen → dispatch(gameEnded)              // Übergangsphase = freies Spiel (DD-6-Analogon)
    playableNotes = computePlayableNotes(range)       // ZENTRALER Filter: verfügbar ∩ nicht-defekt ∩ Halbtöne
    renderHeader + renderKeyboard                     // Signature umfasst die Umschaltung → Neuaufbau
    engine.stopPlayback()                             // S4-Präzedenzfall: jeder tatsächliche Konfigurationswechsel stoppt
    if Runde war offen:
        if playableNotes.length ≥ 2 → dispatch(gameStarted { notePool: playableNotes })   // A-11: neues Spiel, Zähler-Reset im Übergang
        else → showMessage('tooFewPlayableNotes') + renderHeader                          // E5: Start-Schutz, kein Zähler-Reset
  ```

  **Warum keine erneute Vorbereitung (`beginPreparation`)?** `prepareRange`
  enumeriert stets den **vollen** Bereich inkl. Schwarztasten, und der
  Puffer-Cache hält alle Bereichstöne (§6.2, architecture.md AA-7): der
  gefilterte Vorrat ist ohne Vorbereitung vollständig bekannt. Der synchrone
  `gameStarted`-Dispatch ist beobachtbar äquivalent zur verzögerten
  `startPending`-Auflösung des Tonumfang-Wechsels — ohne den asynchronen
  Zwischenschritt und ohne erneutes Dekodieren gecacheter Puffer (DD-11).

  **Vorbereitung läuft (Tonumfang kurz zuvor gewechselt):** derselbe Codepfad
  ist harmlos — der Abschluss-Handler der laufenden Vorbereitung rechnet
  `playableNotes` über denselben zentralen Filter neu (er respektiert die
  Umschaltung, weil `computePlayableNotes` gegen `halftonesIncluded` filtert)
  und löst ein ggf. gesetztes `startPending` mit dem gefilterten Vorrat auf
  (§8). `startPending` selbst wird von S7 weder gesetzt noch verworfen.

  **Kein No-op möglich:** das Flip-Muster — die Checkbox feuert `change` nur
  bei tatsächlicher Umschaltung, und der Handler kippt `halftonesIncluded`
  (Flip wie `onLabelsToggled`); das programmatische Re-Sync (`checked` setzen
  im `render`, REQ-063-Muster) feuert kein `change`-Ereignis. Jeder
  Handler-Aufruf ändert also den Zustand und ist ein angewendeter
  Konfigurationswechsel.

- **Defekter Ton (`onNoteError`):** Ton aus `playableNotes` entfernen,
  Taste sperren (Klasse, Druck → Meldung), Meldung; wenn der Ton der
  **aktuelle Zielton** ist und ein Spiel läuft → `gameEnded` + Meldung
  `gameAbortedTargetUnavailable`; Zähler bleiben (wahrheitsgetreu, kein REQ
  verlangt Reset).
- **Beschriftung umschalten (REQ-063):** `labelsVisible` toggeln,
  `renderKeyboard`; nicht persistiert (REQ-056 AC2).

- **S8 — Tagesstatistik schreiben (REQ-069 AC1, F6, DD-15):** nach jedem
  Maschinen-Schritt, dessen Effekte `roundStarted` oder `roundCorrect`
  enthalten, wird — **nach** der Zähler-Anwendung, vor dem render — der
  Tagesbestand aktualisiert und sofort persistiert:

  ```
  roundStarted-Effekt:
      openRoundDateKey = localDateKey(clock())           // Starttag der Runde (DD-13, AA-8)
      statistics = recordStatisticsEvent(statistics, openRoundDateKey, 'roundStarted')
  roundCorrect-Effekt:
      statistics = recordStatisticsEvent(statistics, openRoundDateKey, 'roundCorrect')
        // Runde gehört zum Tag ihres Starts — ein roundCorrect landet nie auf
        // einem Tag ohne zugehöriges roundStarted (Invarianten-Erhalt, §11 Fall 18)
  danach:
  statistics = pruneToWindow(statistics, todayKey())     // 30-Tage-Fenster (G3, DD-17)
  result   = statisticsStore.save(statistics)            // vollständiger Bestand (§5.2)
  if result.kind === 'error' und noch nicht gemeldet:
      showMessage('statisticsSaveFailed')                // max. 1×/Sitzung (DD-15)
  ```

  Die `roundStarted`-/`roundCorrect`-Effekte sind zugleich die Zähler-Effekte
  (§5.1) — die Statistik ist eine Projektion derselben Ereignisse, **keine
  zweite Zähllogik**. Fehlt der Starttag einer Runde im Bestand (Löschen
  während offener Runde, §11 Fall 20), ergänzt der Kern ihn vor dem
  `roundCorrect` erneut — der Throw-Guard bleibt ein reiner
  Programmierfehler-Wächter. Ein `save`-Fehler verändert `statistics` im
  SessionState **nicht rückwirkend** (der Kern bleibt wahrheitsgetreu für die
  Sitzung); nur die Persistenz schlägt fehl. Freies Spiel erzeugt keine
  `roundStarted`-/`roundCorrect`-Effekte ⇒ kein Schreiben (REQ-069 AC1, F6).

- **S9 — Statistik-Ansicht öffnen/schließen (REQ-067, E11):**
  `onStatisticsToggled()` (Statistik-Knopf der Hauptansicht) setzt
  `statisticsVisible = true`, `onStatisticsBack()` (Rückkehr-Knopf) wieder
  `false`; beides ist ein **kein** `reduceGameState`-Ereignis: Maschine,
  Zähler, `startPending` und `playableNotes` bleiben exakt unverändert — eine
  offene Runde bleibt offen (REQ-067 AC2), eine laufende Wiedergabe bleibt
  unberührt (kein `unlock()`, kein Stopp). Render-Umschaltung:
  `renderStatistics` (Sichtbarkeit der Section) plus `renderHeader` bei der
  Rückkehr zur Hauptansicht; **kein** `renderKeyboard` — die Klaviatur-DOM
  bleibt vollständig unverändert (Struktur-Signatur unverändert, DOM-Stabilität
  §9.2). Auch während der Statistik-Ansicht eingehende Zähler-Änderungen sind
  strukturell ausgeschlossen (die Tastatur ist ausgeblendet), aber der Fluss
  bleibt korrekt: ein S8-Schreiben würde `renderStatistics` aktualisieren.
- **S10 — Statistik-Daten löschen (REQ-070, F4, DD-14):**
  `onStatisticsClearRequested()` (Löschen-Knopf) schaltet die Ansicht in den
  **Inline-Bestätigungsmodus** (Bestätigen/Abbrechen — kein `window.confirm`,
  DD-14); **Abbrechen** kehrt ohne Aktion zurück, es wird nichts gelöscht.
  **Bestätigen** (`onStatisticsClearConfirmed()`) →
  `statisticsStore.clear()` → bei `ok`: `statistics = leer` im SessionState →
  `renderStatistics` zeigt die Leeransicht (REQ-068 AC4, F7); bei `error`:
  Meldung `statisticsSaveFailed` (DD-15) — der Bestand bleibt unverändert.
  Session-Zähler, Spielzustand, Einstellungen und `statisticsVisible` bleiben
  unberührt (REQ-070 AC4 — bewusster Gegensatz zum Zähler-Verhalten des
  Abbrechen-Knopfs, REQ-064/D3: hier ist das Leeren gerade die Absicht). Nach
  Bestätigung ist der Speicher dauerhaft geleert (Überlebt-Neuladen-Check im
  E2E, REQ-070 AC2).

- **S11 — Referenzton wählen (REQ-071, H1–H3, DD-18):**
  `onReferenceSelected(note | null)` (Referenzton-Select, Wert `''` =
  „Kein Referenzton" = `null`): `unlock()` bewusst **nein** (eine Select-
  Änderung ist keine Audio-Geste und spielt nichts); identische Auswahl
  (`notesEqual` bzw. beidseitig `null`) ist ein No-op **ohne Render**; sonst
  setzt der Kern `referenceNote` und ruft nur `renderHeader` (DD-4-Projektion,
  Re-Sync des Selects) — **kein** Maschinen-Ereignis, kein Zähler-, Spiel-,
  Vorrats- oder Wiedergabe-Einfluss (AC4); die Wirkung entfaltet sich bei der
  nächsten Zielton-Übergabe (`gameStarted`, `keyReleased` — DD-7-Muster).
  Defensiv-Guard: eine Auswahl außerhalb des spielbaren Vorrats
  wird abgewiesen (die View deaktiviert solche Optionen bereits, AC3).
  **Rückfall (H3):** an jeder Stelle, die `playableNotes` neu berechnet
  (S4-Bereichswechsel — gegen den neuen Bereich, S7-Halbtöne-Abwahl,
  `handleNoteError`, Vorbereitungsabschluss), prüft `pruneReference(pool)`,
  ob der gewählte Ton noch im Vorrat liegt — falls nicht, `referenceNote =
null`; das Select re-synchronisiert über den nächsten Header-Render
  (der Vorbereitungsabschluss rendert den Header grundsätzlich, damit die
  Optionen nach dem ersten Vorbereitungsabschluss freigeschaltet werden).

- **S12 — Klangquelle wählen (REQ-072, DD-19):**
  `onSoundSourceSelected(sourceId | null)` (Klang-Select, Wert `''` =
  „Eigene Töne" = `null`, Normalisierung `'' → null`): `unlock()` bewusst
  **nein** (eine Select-Änderung ist keine Audio-Geste, H2-Muster); identische
  Auswahl ist ein No-op **ohne Render** (REQ-063-Muster). Sonst spiegelt der
  Fluss `onRangeSelected` **ohne Validierung**: eine offene Runde endet
  (`gameEnded`, Runden-Zwischenstand = freies Spiel, DD-6-Analogon),
  `startPending` bleibt erhalten bzw. wird gesetzt (Auto-Start nach dem
  Abschluss der frischen Vorbereitung — A-11-Muster); dann:
  `soundSourceFailureReported = false` (Latch-Reset),
  `unavailableNoteKeys.clear()` (Fehlermarken sind quellenbezogen —
  Rehabilitation, AC3), `renderHeader` (Select-Re-Sync, Pool resynchronisiert
  am Vorbereitungsabschluss), `engine.stopPlayback()` (S4/DD-10-Präzedenzfall:
  jeder tatsächliche Konfigurationswechsel stoppt),
  `engine.setSoundSource(sourceId)` (Loader-Swap + Cache-Leerung) und
  `beginPreparation(range)` (erneute Vorbereitung gegen die neue Quelle). Ein
  Quell-Ausfall während der Vorbereitung zeigt einmal `soundfontUnavailable`
  (AC4) und unterdrückt die je-Ton-Meldungen, ohne die Ausschlüsse zu ändern;
  der Vorbereitungsabschluss berechnet den Vorrat über denselben zentralen
  Filter und löst `startPending` wie bei S4 auf.

---

## 8. Konkurrenz, Abbruch, Stale-Results (Ordering, Cancellation)

Eingabe-Ereignisse werden **synchron in Ankunftsreihenfolge** verarbeitet;
es gibt keine Debounces und keine Timer in der Logik (der einzige Timer-Bereich
ist die samplegenaue Slot-Planung in der Engine).

| Szenario                                                              | Regel                                                                                                                                                                                                                                                                                                                                |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tastendruck während laufender Einzelwiedergabe (freies Spiel)         | **Ablöse:** laufender Ton sofort (~15 ms Fade) gestoppt, neuer Ton sofort (REQ-022 AC1/AC2)                                                                                                                                                                                                                                          |
| Tastendruck während laufender Wiedergabe (Runde offen)                | **Versuch** (REQ-041 AC1, AA-2): Ablöse sofort; **nur der Tastenton** spielt (REQ-042 AC1, Nutzerentscheid 2026-10-31); Bewertung/Zähler beim Drücken                                                                                                                                                                                |
| Loslassen des letzten Kontakts bei offener Runde                      | **Zielton erneut** (`keyReleased` → `playNotes([targetNote])`, REQ-042 AC2): Ablöse schneidet den klingenden Tastenton ab; kein Zustands-/Zähler-Effekt (REQ-042 AC3)                                                                                                                                                                |
| Loslassen im freien Spiel                                             | **Stopp:** `keyReleased` im `idle` → `stopPlayback`-Effekt; der klingende Tastenton verstummt sofort, kein zusätzlicher Ton (REQ-065 AC2, D8/D10)                                                                                                                                                                                    |
| Loslassen bei mehreren gehaltenen Kontakten („Akkord")                | die Zielton-Wiederholung feuert erst, wenn der **letzte** gehaltene Kontakt endet (§9.3); jeder Kontakt bleibt eigener Versuch                                                                                                                                                                                                       |
| Spielstart-Button während Wiedergabe/Runde                            | Neues Spiel: `gameStarted`; `playNotes([targetNote])` löst Ablöse aus; Zähler-Zurücksetzen im selben Übergang (REQ-047 AC2)                                                                                                                                                                                                          |
| Abbrechen-Button bei offener Runde (REQ-064)                          | `gameEnded` → `idle` (freies Spiel); danach `stopPlayback()` direkt im Kern (D5, DD-10); Zähler unverändert, keine neue Runde, kein Dialog (D3, AC3/AC5/AC7)                                                                                                                                                                         |
| Abbrechen-Button bei ausstehendem Start (`startPending`)              | `startPending` wird **vor** dem Dispatch verworfen; die laufende Vorbereitung resolved später ohne Auto-Start — danach startet kein verzögerter Spielstart (D4/D6, AC8); `stopPlayback()` im Kern                                                                                                                                    |
| Abbrechen-Button im freien Spiel ohne `startPending`                  | defensiver No-op — kein Dispatch, kein Stopp (S6)                                                                                                                                                                                                                                                                                    |
| Tonumfang-Wechsel während Runde                                       | `gameEnded` → `idle`; Vorbereitung; danach `gameStarted` (neues Spiel, A-11/REQ-032 AC2); alte Wiedergabe gestoppt; Übergangszeitraum = freies Spiel                                                                                                                                                                                 |
| Tonumfang-Wechsel während Wiedergabe                                  | `stopPlayback()`; altes Spiel ggf. beendet (Zeile oben)                                                                                                                                                                                                                                                                              |
| Mehrfach-Spielstart während Vorbereitung                              | `startPending` merkt **einen** ausstehenden Start; erneuter Druck ist No-op                                                                                                                                                                                                                                                          |
| Tastendruck während Vorbereitung                                      | sofort verarbeitet (freies Spiel; undekodierter Ton spielt „play-when-ready", §6.2)                                                                                                                                                                                                                                                  |
| Tonumfang-Wechsel während laufender Vorbereitung                      | **Stale-Schutz:** der Kern führt eine monoton steigende `preparationRunId`; ein Resolve mit alter Nummer wird verworfen — nur die letzte Vorbereitung gilt; neuer Auftrag ersetzt den alten                                                                                                                                          |
| Halbtöne-Umschalter bei offener Runde (REQ-066 AC4, E4)               | `gameEnded` → Übergangsphase = freies Spiel (DD-6-Analogon); zentraler Filter + Tastatur-Neuaufbau; `stopPlayback()` (S4-Präzedenzfall); danach synchron `gameStarted` mit dem gefilterten Vorrat (A-11: Zähler-Reset im Übergang, DD-11); bei < 2 spielbaren Tönen stattdessen Meldung `tooFewPlayableNotes` ohne Zähler-Reset (E5) |
| Halbtöne-Umschalter im freien Spiel (REQ-066 AC4)                     | nur zentraler Filter + Tastatur-Neuaufbau + `stopPlayback()` (jeder tatsächliche Konfigurationswechsel stoppt, S4-Präzedenzfall); kein Start, kein Maschinen-Ereignis                                                                                                                                                                |
| Halbtöne-Umschalter während laufender Vorbereitung                    | nur Zustandsupdate (Flip + Filter sofort); **kein zweiter Vorbereitungs-Auftrag** — der Abschluss-Handler rechnet `playableNotes` über denselben zentralen Filter neu und löst ein ggf. gesetztes `startPending` mit dem gefilterten Vorrat auf (S7, AA-7)                                                                           |
| Referenzton-Wechsel während laufender Wiedergabe/Runde                | kein Stopp, kein Maschinen-Ereignis — reines Sitzungsfeld (REQ-071 AC4); wirkt auf den **nächsten** Zielton-Auftrag (`[Referenzton, Zielton]`, DD-18); Tasten-Aufträge bleiben einstellig (H1)                                                                                                                                       |
| Referenzton verliert die Spielbarkeit (Bereichswechsel/Abwahl/Defekt) | Rückfall auf „Kein Referenzton" (`pruneReference`, H3/AC5); keine Zusatz-Meldung — der auslösende Vorgang meldet sich selbst (NFR-007); Select re-synchronisiert über den nächsten Header-Render                                                                                                                                     |
| Auftrag während gehaltener Kette (Dekodier-Warteschlange)             | gehaltene Kette wird verworfen, neuer Auftrag übernimmt; laufende Dekodierung füllt nur den Cache                                                                                                                                                                                                                                    |
| Zielton-Ziehung bei notePool-Größe 2                                  | Folgeton deterministisch der andere Ton (REQ-044 AC2, konsistent REQ-031 AC2)                                                                                                                                                                                                                                                        |

Begründung der Übergangsphase (DD-6): Ein sofortiger Neustart vor
Vorbereitungsabschluss würde Zieltöne aus einem Bereich ziehen können, dessen
Verfügbarkeit unbekannt ist; eine Eingabesperre in der Übergangsphase würde
REQ-041 AC1 widersprechen („jeder Tastendruck während einer offenen Runde ist
ein Versuch“). Freies Spiel in der Übergangsphase ist die einzige Regel, die
beides verletztungsfrei verbindet.

---

## 9. UI-Struktur

### 9.1 DOM-Gerüst (`index.html` + `ui/app-view.ts`)

```
<main id="app">
  <header id="header">                       ← fest sichtbar (REQ-052 AC1, architecture §9)
    <h1>Gehörbildung</h1>
    <div id="counters">Richtig erkannt: <output> · Insgesamt: <output> · Quote: <output></div>
    <div id="feedback" role="status" aria-live="polite"></div>   ← Getroffen!/Verfehlt/leer
    <div id="controls">
      Tonumfang: [Unter <select>] – [Oben <select>]              ← Optionen = Manifest-Töne (AA-1)
      Referenzton: [<select id="reference-select">]              ← REQ-071 (H2): Option „Kein Referenzton" (Wert '') + Katalog-Töne; Optionen außerhalb des spielbaren Vorrats deaktiviert (AC3, Muster REQ-066 AC3); Standard „Kein Referenzton", nicht persistiert (REQ-056)
      Klang: [<select id="sound-source-select">]                 ← REQ-072 (AC1): Option „Eigene Töne" (Wert '' = gebündelte Töne) + kuratierte Soundfont-Instrumente; Standard „Eigene Töne", nicht persistiert (REQ-056); Re-Sync je renderHeader (REQ-063-Muster)
      <label id="halftones-toggle-label" class="control-label"><input type="checkbox" id="halftones-toggle" checked /> <span id="halftones-toggle-text"></span></label>  ← Halbtöne-Umschalter (REQ-066, E1): Standard eingeschaltet, nicht persistiert (REQ-056)
      <button id="game-start">Spiel starten | Neues Spiel</button> ← Label abgeleitet aus Spielzustand
      <button id="game-abort" disabled>Spiel abbrechen</button>    ← dauerhaft gerendert (D2); enabled iff Runde offen oder startPending (D4/D6)
      <button id="statistics-toggle">Statistik</button>            ← REQ-067 AC1 (F1): öffnet die Statistik-Ansicht
      <label><input type="checkbox"> Notennamen zeigen</label>     ← REQ-063 (Kann), Anzeigezustand
    </div>
  </header>
  <div id="messages" role="alert"></div>     ← NFR-007; Meldung bleibt bis zur nächsten (kein Timer)
  <div id="keyboard-area">                   ← overflow-x: auto (REQ-061 AC2)
    <ol id="keyboard" aria-label="Klaviatur"> … Tasten … </ol>
  </div>
  <section id="statistics-view" hidden>      ← REQ-067 (E11): eigene Ansicht, kein Popup;
    <div id="statistics-head">
      <h2>Statistik</h2>
      <button id="statistics-back">Zurück</button>             ← REQ-067 AC1: Rückkehr (S9)
      <button id="statistics-clear">Statistik-Daten löschen</button>  ← REQ-070 AC1 (S10)
      <div id="statistics-confirm" hidden>                     ← Inline-Bestätigung (DD-14): Bestätigen/Abbrechen
        <button id="statistics-clear-confirm">Löschen bestätigen</button>
        <button id="statistics-clear-cancel">Abbrechen</button>
      </div>
    </div>
    <div id="statistics-chart" aria-label="Fortschritt der Gehörbildung"> … Balkengruppen … </div>
    <p id="statistics-empty" hidden>                            ← Leeransicht (REQ-068 AC4, F7)
  </section>
</main>
```

Button-Label und Anzeigetexte sind deutsche UI-Strings aus `ui/texts.ts`
(REQ-060); die DOM-IDs/Klassen sind Code und englisch.

### 9.2 Klaviatur-DOM (`ui/keyboard-view.ts`)

- **Weiße Tasten:** Flex-Kinder in natürlicher Reihenfolge; **schwarze Tasten**
  absolut positioniert: Position der Schwarztaste hinter weißer Taste k
  (0-basiert) = `(k+1) × weißBreite − schwarzBreite / 2`, Breite
  ≈ 62 % der Weißen, Höhe ≈ 60 %. Die Schwarz-/Weiß-Klassifikation nutzt
  `!isBlackKey(note)` aus der Domäne (§4.1) — das view-lokale
  `WHITE_NOTE_NAMES`-Set ist entfallen (ein Owner, A-3/AA-1).
- **Mindestbreite/NFR-004:** weiße Taste ≥ 44 px; der Tastatur-Container ist
  `max(100 %, anzahlWeiße × 44 px)` breit; bei weniger Tasten wachsen die
  Tasten bis zur verfügbaren Breite (REQ-012 AC2), bei mehr wird horizontal
  gescrollt statt verkleinert (REQ-061 AC2). Hoch-/Querformat funktioniert
  über das Kopfzeile-plus-Scrollbereich-Layout (REQ-061 AC3, OF-10).
- **Taste** = `<button type="button" class="key white|black" data-note="Fis3">`
  mit Beschriftungs-`<span>`; Beschriftung = Notenname (deutsch, A-3 —
  fachlicher Datenwert), Oktavzahl zusätzlich auf C-Tasten (Orientierung;
  widerspricht REQ-040 AC2 nicht, da gleichmäßig); Standard sichtbar
  (REQ-062, Soll), Toggle ohne Persistierung (REQ-063, REQ-056 AC2).
- **Deaktivierte Schwarztasten (REQ-066 AC3, E3):** die Deaktivierung ist
  eine reine Render-Ableitung aus dem Sitzungszustand (DD-4):
  `button.disabled = isBlackKey(note) && !session.halftonesIncluded`; der
  zugängliche Disabled-Zustand entsteht durch das `disabled`-Attribut, die
  Dimm-Darstellung über die neue Klasse `deactivated` — bewusst **verschieden**
  von `unavailable`. **Präzedenz:** deaktiviert gewinnt vor `unavailable`
  (der Ton ist in beiden Fällen nicht spielbar — nur die Ursache unterscheidet
  sich: Umschaltung statt Dateifehler). Die Ansicht verwirft Kontakte auf
  deaktivierten Tasten bereits im Delegations-Handler (§9.3): die native
  Aktivierungssperre genügt allein nicht, weil der delegierte `pointerdown`
  im Container dennoch ankommt — nur so bleibt es bei „keine Reaktion auf
  Zeigereingriff" ohne eine falsch-ursächliche REQ-020-Meldung.
- **Nicht verfügbare Töne:** Klasse `unavailable` (optisch reduziert) —
  bewusst **nicht** `disabled`: der Druck soll die Meldung zeigen (REQ-020
  AC2, kein stummer Tastendruck).
- **Keine Zielton-Hervorhebung** (REQ-040 AC2): keine Logik, keine Klasse —
  strukturell ausgeschlossen; alle Tasten gleichmäßig beschriftet (REQ-062
  AC2).
- **Struktur-Signatur:** `computeSignature` umfasst Tonumfang, Beschriftung,
  Verfügbarkeit **und den Umschalter-Bit** (`halftonesIncluded` als `'1'`/`'0'`)
  — der Bit deckt den Randfall ab, dass alle Schwarztasten ladefehlerhaft
  sind und `playableNotes` allein die Umschaltung nicht verrät.
- **Neuaufbau** nur bei Tonumfang-/Beschriftungs-/Verfügbarkeits-/Halbtöne-
  Änderung (`renderKeyboard`); ein Neuaufbau pro Ereignis würde Pointer-Capture
  während einer Geste zerstören.

### 9.3 Eingabe (REQ-013, REQ-042)

- **Event-Delegation** am Tastatur-Container: `pointerdown` (nur primäre
  Taste/Finger/Stift) → `closest('[data-note]')` → `onKeyPress`. Kontakte auf
  **deaktivierten** Tasten (REQ-066 AC3) werden **vor** der Verfolgung
  verworfen — keine Reaktion auf Zeigereingriff: die native Sperre verhindert
  die Aktivierung, aber der delegierte `pointerdown` erreicht den Container
  dennoch; die Ansicht prüft daher `disabled`, bevor sie den Kontakt merkt
  (kein Druck, kein Lösseffekt, keine falsch-ursächliche Meldung).
- **Kein** `click`-Listener ⇒ kein Doppel-Feuer aus Touch+Click (REQ-013 AC2);
  `pointerdown` feuert genau einmal pro Kontakt ⇒ **kein Auto-Repeat** bei
  gehaltenem Finger (REQ-013 AC2). Keine Tastatur-(Enter/Leertaste)-Aktivierung
  — Pointer-only (OF-A-5).
- **Loslassen-Erkennung (REQ-042, Nutzerentscheid 2026-10-31):** jede View
  merkt die Pointer-Ids ihrer Tastenkontakte in einem Set; `pointerup` und
  `pointercancel` werden auf **Window-Ebene** gehört (blubbern von jedem
  Element hoch) und entfernen die Id. Nur wenn der **letzte** gehaltene Kontakt
  endet, ruft die View `handlers.onKeyRelease` (Zielton-Wiederholung bei
  offener Runde, REQ-042 AC2; im freien Spiel stoppt es den klingenden
  Tastenton, REQ-065 AC2, D10). Nicht verfolgte Zeiger (z. B. Klicks auf
  Steuerungen) werden ignoriert.
  **Alternative verworfen:** `setPointerCapture` je Druck — mehr
  Buchführung (Freigabe, Ausnahmen) ohne Mehrwert; Window-Listener sind
  robust, wenn der Zeiger die Taste während der Geste verlässt, und berühren
  `touch-action: pan-x` nicht.
- **`touch-action: pan-x`** auf Tasten und Bereich: horizontales Ziehen scrollt
  den Bereich, Antippen spielt. Bekannter Trade-off (dokumentiert): beginnt
  eine Scroll-Geste auf einer Taste, ist der anfängliche `pointerdown` bereits
  ausgelöst (Ton bzw. Versuch); der `pointercancel` der Scroll-Übernahme zählt
  als Loslassen des Kontakts (Zielton-Wiederholung bei offener Runde).
  Alternativen verworfen: Auslösen bei
  `pointerup` nach Bewegungsprüfung (spürbare Latenz, NFR-002-Gefühl);
  separater Scroll-Streifen (zusätzliche UI, unüblich). Scrollen ist nur bei
  sehr großen Umfängen nötig — seltener Fall.
- **iOS-Callout-Unterdrückung (Deployment-Fix 2026-11-01):** auf `#keyboard`
  gilt zusätzlich `-webkit-touch-callout: none` (neben dem bestehenden
  `user-select: none`) — das lange Antippen der Notennamen-Beschriftung löst
  auf iOS sonst den „Kopieren“-Dialog aus; die Beschriftung ist rein
  display-only (REQ-062/063), ein Textauswahl-/Clipboard-Verhalten ist dort
  nicht erwünscht.
- Physische Tastatur: out of scope (OF-A-5).

### 9.4 Anzeigen

- **Zähler/Quote (REQ-052/053):** `textContent`-Updates der drei Ausgaben;
  Quote `x %` oder `—` (Neutral-Element bei 0). Updates unmittelbar nach
  Bewertung (REQ-052 AC2 — render nach jedem Ereignis).
- **Feedback (REQ-043 AC3, OF-4):** rein visuell, deutsch (Strings aus
  `ui/texts.ts`): „Getroffen!“ / „Verfehlt – noch einmal versuchen“ / leer;
  Zustandsattribut (DD-4), kein akustisches Signal, kein Timer.
- **Meldungen (NFR-007):** zentral in `ui/texts.ts`, Deutsch, mit Ursache
  (Beispiele: „Untergrenze liegt über der Obergrenze …“, „Der Ton Fis3 kann
  nicht abgespielt werden (Datei fehlt oder ist beschädigt).“).
- **Spielstart-Button (REQ-047):** „Spiel starten“ im `idle`-Zustand,
  „Neues Spiel“ während Runde; Druck während Vorbereitung ist No-op
  (`startPending`).
- **Abbrechen-Button (REQ-064, D1/D2):** dauerhaft gerendert neben dem
  Start-Button (kein Layout-Shift), deutsche Beschriftung „Spiel abbrechen“
  aus `ui/texts.ts` (sichtbarer Text — kein zusätzliches Aria-Label nötig,
  konsistent zum Start-Button); `disabled` genau dann, wenn **keine** Runde
  offen **und** kein `startPending` ist — abgeleitet im `renderHeader` aus
  `game.phase + startPending` (DD-4: reine Projektion, kein eigener
  UI-Zustand); der zugängliche Disabled-Zustand entsteht durch das
  `disabled`-Attribut. Betätigung → `onGameAbort` (S6).

### 9.5 Statistik-Ansicht (`ui/statistics-view.ts`)

- **Rolle (REQ-067, E11):** die Ansicht ist ein `<section>`-Bereich derselben
  App (kein Popup, kein `window.open`) — gerendert aus dem Core-Status
  (`statisticsVisible`): bei `true` sichtbar (`header` und `keyboard-area`
  bleiben gerendert, sind aber ausgeblendet; die Statistik-Ansicht ersetzt die
  sichtbare Hauptansicht), bei `false` `hidden`. Der **Meldungsbereich**
  (`#messages`) bleibt in beiden Ansichten sichtbar (NFR-007/REQ-069 AC4,
  DD-15): Speicherfehler können auch während der Statistik-Ansicht auftreten
  (fehlerhaftes Löschen, S8-Schreiben) und müssen lesbar bleiben. Ein eigenes Fenster entfällt bewusst: PWA-Standalone
  und Mobilgeräte haben kein Fensterkonzept, und der geteilte SessionState
  bleibt so testbar (F1, verworfene Alternative: `window.open` —
  Zustandsspiegelung über Fenster-Grenzen wäre nicht DOM-frei testbar).
- **Kopf (REQ-067 AC1/AC3):** Titel „Statistik", Rückkehr-Knopf (→
  `onStatisticsBack`, S9) und Löschen-Knopf (→ `onStatisticsClearRequested`,
  S10); alle Beschriftungen deutsch aus `ui/texts.ts` (AC3).
- **Inline-Bestätigung (REQ-070 AC1, DD-14):** der Löschen-Knopf löscht nicht
  direkt — er schaltet auf `statisticsClearPending = true` um; `renderStatistics`
  leitet daraus die Bestätigungsschaltfläche ab (Bestätigen →
  `onStatisticsClearConfirmed`; Abbrechen → zurück in den Normalmodus).
  **Kein** `window.confirm`: nicht in Playwright steuerbar und nicht mit
  `FakeAppView` prüfbar; das Muster folgt DD-4 (Zustand im Kern, Ansicht
  rein abgeleitet — wie `startPending`).
- **Sichtbare Legende (REQ-068 AC1, Review 2026-11-01):** über dem Diagramm
  legt eine zweizeilige Legende die Farben an die Begriffe (Farbmarker +
  „richtig erkannt" / „insgesamt" aus `texts.ts`) — die Balken allein wären
  nur farbkodiert; Barrierefreiheit (aria-labels) und Legende ergänzen sich.
- **Balkendiagramm ohne Library (REQ-068, E12/E13):** reine DOM/SVG-Erzeugung —
  die Wochenansicht (G2) aggregiert die Fenster-Tage (`sortDays` →
  `aggregateWeeks`): je **Kalenderwoche** eine Gruppe aus zwei Balken
  („richtig erkannt", „insgesamt"), Balkenhöhe relativ zum Wochen-Maximum
  der „insgesamt"-Werte (leere Woche ⇒ Minimalhöhe, kein Div-by-zero); feste
  Balkenbreite, Container `overflow-x: auto` bei vielen Wochen (analog
  Klaviatur-Muster, REQ-061 AC2); Wochen aufsteigend; Wochen ohne Daten
  erscheinen nicht (REQ-068 AC2). Beschriftung deutsch: „KW 44" plus
  kompakter Zeitraum (z. B. „26.10.–1.11.2026", `Intl.DateTimeFormat('de-DE')`);
  jede Wochengruppe erhält ein `aria-label` (z. B. „Kalenderwoche 44
  (26.10.–1.11.2026): 3 richtig erkannt, 5 insgesamt"), das Diagramm-`<div>`
  eine Gruppe-Rolle mit deutschem Label.
- **Leeransicht (REQ-068 AC4, F7):** ist der Bestand leer (nie gespeichert
  oder gelöscht), erscheint eine verständliche deutsche Meldung
  (`statisticsEmpty`) statt eines leeren Diagramms — reine Render-Ableitung
  aus `aggregateWeeks(sortDays(statistics)).length === 0` (DD-4).
- **Kein eigener Fachzustand:** alle Anzeigen (Balken, Leeransicht,
  Bestätigungsmodus) sind Projektionen aus `SessionState.statistics`,
  `statisticsVisible` und `statisticsClearPending` (DD-4); die Ansicht kennt
  nur `core/types.ts` + `ui/texts.ts`.

---

## 10. DESIGN-DECISIONS (mit Alternativen und Trade-offs)

### DD-1 — OF-A-2: Pausenlänge/Abstandsgestaltung = 0,4 s, Slot-Modell mit Ausblenden

**Entscheidung:** `SEQUENCE_GAP_SECONDS = 0.4` s zwischen aufeinanderfolgenden
Tönen einer Sequenz; jeder Ton wird beim Beginn des nächsten mit
`SLOT_FADE_SECONDS ≈ 0.04` (40 ms) Fade-out ausgetaktet („Slot“). Ein
Konstantenort, ein Verhalten.

- **Alternativen:** (a) 0,3 s — schneller, aber Risiko des Verschmelzens mit
  der Ausklangphase der Aufnahme; (b) 0,5 s — träger bei langen Retry-Ketten
  (mehrfach pro Runde); (c) Töne in natürlicher Dateilänge mit festem
  Start-zu-Start-Abstand — Tempo hängt von (noch unbekannten, OF-R2-1)
  Dateilängen ab und verletzt REQ-022 AC3 streng (Ausklang überlappt den
  nächsten Anschlag).
- **Begründung:** Mitte der Architektur-Empfehlung (0,3–0,5 s); exakt über
  `AudioContext`-Zeit planbar; strikt überlappungsfrei unabhängig von den
  Dateien; die Ablöse im freien Spiel bleibt von der Konstante unberührt
  (sofort).
- **Trade-off:** Bei sehr kurzen Aufnahmen entsteht eine rhythmische
  „Staccato“-Wirkung; akzeptabel für Vergleichszwecke, mit einer Konstante
  jederzeit feinjustierbar.

### DD-2 — OF-A-4: Lazy-Dekodierungs-Schwellwert = 24 Töne (2 Oktaven)

**Entscheidung:** `LAZY_DECODE_THRESHOLD = 24`. Bereiche ≤ 24 Töne: Voll-Vor-
Dekodierung bei Sitzungsstart/Bereichswechsel. Bereiche > 24: Dekodierung bei
Bedarf pro Ton + sequenzielle Hintergrund-Serie des Rests; dekodierte Puffer
bleiben zwischengespeichert, **kein Eviction**.

- **Begründung:** dekodierte PCM ≈ 0,5–0,7 MB je Ton (Float32, 1,5–2,5 s
  Aufnahme) → 24 Töne ≈ 12–17 MB (auf Mobilgeräten unkritisch), 88 Töne
  (Gesamtklaviatur) ≈ 45–62 MB (kritisch). Der Standardbereich (13 Töne) liegt
  weit darunter — er verhält sich identisch zu Voll-Preload (einfachster Fall
  zuerst, architecture E8).
- **Alternativen:** (a) 13 — Lazy greift schon bei 1–2-Oktav-Alltagsbereichen;
  erste Drucks-Latenz für gewöhnliche Nutzung unverhältnismäßig; (b) 36/48 —
  mehr Startspeicher/-arbeit, bevor Lazy greift, ohne konkreten Nutzen, da der
  reale Gesamtbereich offen ist (OF-A-3).
- **Trade-offs:** über dem Schwellwert kann der erste Druck eines Tons
  ~100–300 ms Latenz haben (NFR-002 gilt pro Ton erst nach „Aufwärmen“); die
  aufsteigende Hintergrund-Serie mildert dies im üblichen Tief-nach-hoch-Spiel.
  Kein Eviction hält das Design einfach; der Bestand ist durch das Manifest
  begrenzt — falls Messungen Probleme zeigen, ist ein LRU eine isolierte
  Erweiterung (explizit **nicht** v1).

### DD-3 — Freies Spiel läuft durch die Spiel-Maschine (`idle` + `attempt`)

Konkretisierung von architecture.md §5 S1. **Verworfene Alternative:** der
Kern spielt freie Töne direkt an die Engine (zwei Quellen der Wiedergabe-
Politik). **Begründung:** alle Wiedergabe-Entscheidungen an einem Ort (E7),
Kern bleibt reiner Executor, freies Spiel ist einheitlich testbar.

### DD-4 — Feedback ist Zustandsattribut, kein UI-Effekt

Architecture.md §3 nennt konzeptionell den Effekt „zeige Feedback Z“; konkret
ist `feedback` Attribut des Spielzustands (§4.4) und das Rendering rein
abgeleitet. **Verworfene Alternative:** Display-State im Kern + Effekt
(doppelte Zustandsführung, Timer-Gefahr). **Begründung:** ein Owner, keine
Timer, REQ-043 AC3 erfüllt.

### DD-5 — Ein Wiedergabe-Auftragstyp (`playNotes`) statt Einzelton + Sequenz

**Begründung:** ein Kündigungs-/Warteschlangenpfad. Seit dem **Nutzerentscheid
2026-10-31 (REQ-042)** sind alle Aufträge im Normalfluss **einstellig**
(Tastenton beim Drücken, Zielton beim Loslassen); die frühere Drei-Ton-Sequenz
`[target, attempt, next]` des korrekten Versuchs ist entfallen. Die
Slot-Sequenz-Mechanik der Engine bleibt als Infrastruktur erhalten (Auftragsform
`playNotes(notes)` unverändert), liegt im Normalfluss aber brach — ein
Mehrfach-Ton-Auftrag bleibt für künftige Bedarfe nutzbar, ohne dass der
Normalfluss davon abhängt.

### DD-6 — Neues Spiel nach Tonumfang-Wechsel beginnt nach der Bereichsvorbereitung

Übergangsphase (~0,3 s Vollmodus) = freies Spiel; Zähler-Zurücksetzen ist an
den `gameStarted`-Übergang gebunden (ein Owner, konsistent mit REQ-047
AC2). **Verworfene Alternativen:** sofortiger Neustart (Zielton könnte
dekodier-defekt sein) oder Eingabesperre in der Übergangsphase (widerspricht
REQ-041 AC1). Im Lazy-Modus ist die Übergangsphase vernachlässigbar klein.

### DD-7 — Spielbare Töne als explizite Kern-Liste (`playableNotes`)

Die Maschine erhält den Zielton-Vorrat als Wert im Ereignis (`notePool`) und
bleibt frei von Datei-/Verfügbarkeitswissen (Domäne rein).
`playableNotes.length ≥ 2` ist Kern-Guard vor jedem Start (Spiegel von
REQ-031 AC2/REQ-044). Die Auswahllisten der UI kommen aus
`NoteCatalog.availableNotes()` (AA-1, REQ-030 AC3).

### DD-8 — English identifiers, German UI strings, German note names as domain data _(revidiert in v0.2)_

**Entscheidung (v0.2, Nutzeranforderung 2026-10-31):** Alle Code-Identifikatoren
(Module, Typen, Funktionen, Variablen, Konstanten, Dateinamen, DOM-IDs/Klassen)
sind **englisch** und beschreiben den Zweck; Dateinamen kebab-case. Deutsch
bleibt bewusst auf drei Rollen beschränkt: (a) **UI-Strings/Meldungen** als
zentrale, getrennte Konstanten in `ui/texts.ts` (i18n-artig — REQ-060: die
UI-Sprache bleibt Deutsch), (b) **fachliche Datenwerte** — deutsche
Notennamen (`C`, `Cis`, …, `H`) und MP3-Dateinamen nach Konvention REQ-021
sind Domänen-_Daten_, kein Code, (c) die Prosa der Dokumente.

**Revision gegenüber v0.1:** v0.1 hatte deutsche Identifikatoren ohne Umlaute
gewählt (Ubiquitous Language, 1:1-Traceability REQ ↔ Code). Der Nutzer hat die
englische Code-Sprache verbindlich vorgegeben; die Revision ist rein benennend
(kein Verhaltensunterschied). Die Traceability bleibt erhalten: die
Traceability-Tabelle (§13) und die Prosa nennen die Fachbegriffe der
Requirements, die Domänen-Datenwerte bleiben deutsch. **Verworfene
Alternative:** deutsche Identifikatoren (v0.1-Stand) — widerspricht der
Nutzeranforderung.

### DD-9 — MP3s unter `public/assets/`, Build-Zeit-Manifest mit Konventionsprüfung

Stabile URLs (`BASE_URL + 'assets/Fis3.mp3'`, Basis-abhängig für
Sub-Verzeichnis-Deployments), Service-Worker-Precache (D2/E6), kein
Hash-Import für Binärdaten. Das Build-Skript
(`scripts/generate-note-manifest.mjs`) prüft Namenskonvention und
Doppelbelegung (stützt OF-R2-1, NFR-006). **Alternative (import-basierte
hashed URLs) verworfen:** Manifest-/SW-Komplexität ohne Nutzen.

### DD-10 — Stopp der Wiedergabe: Maschinen-Effekt beim Lösen, direkter Kern-Aufruf beim Abbrechen

**Entscheidung (Nutzerwunsch 2026-10-31, D8/D10):** Der Wiedergabe-Stopp ist
je nach Ereignisquelle zweigeteilt:

- **Lösen im freien Spiel (REQ-065):** `keyReleased` im `idle` erzeugt den
  Maschinen-Effekt `{ kind: 'stopPlayback' }`; der Kern führt ihn wie jeden
  Effekt aus (`engine.stopPlayback()`). Damit bleiben **alle
  Wiedergabe-Entscheidungen im reinen Maschinen-/Core-Muster** (D10) — das
  Lösen ist ein Spielereignis, sein Wiedergabe-Gegenstück gehört in die
  Maschine (Konsequenz aus DD-3/E7).
- **Spiel-Abbruch (REQ-064):** der Kern ruft `engine.stopPlayback()` **direkt**
  nach dem `gameEnded`-Dispatch auf — analog zum Tonumfang-Wechsel (S4,
  bestehender Präzedenzfall). **Verworfene Alternative:** ein
  `stopPlayback`-Effekt am `gameEnded`-Übergang — ein Abbruch ist kein
  Wiedergabe-Ereignis, `gameEnded` ist bewusst effektfrei (§4.5), und DD-5
  regelt Wiedergabe-Aufträge (`playNotes`), nicht Stopp-Aufrufe; der direkte
  Aufruf hält die Maschine frei von Infrastruktur-Rauschen, das der
  Abbruch-Anlass fachlich nicht beschreibt.

Beide Wege nutzen dieselbe Engine-Mechanik: die laufende Wiedergabe stoppt
mit Interrupt-Fade, und der Stop überholt noch wartende (u. U. erst
dekodierende) Aufträge (`orderRunId`) — ein Druck mit unmittelbarem Lösen
erzeugt keinen nachstartenden Ton (D8, REQ-065 AC3). Die Engine selbst bleibt
funktional unverändert.

### DD-11 — Halbtöne-Umschalter: synchroner Neustart ohne erneute Vorbereitung

**Entscheidung (Nutzerwunsch 2026-10-31, REQ-066, E2–E4):** `onHalftonesToggled`
spiegelt `onRangeSelected` **minus** `beginPreparation`: eine Umschaltung bei
offener Runde beendet das Spiel (`gameEnded`, Übergangsphase = freies Spiel,
DD-6-Analogon) und startet das neue Spiel **synchron** mit dem zentral
gefilterten Vorrat (Bereich ∩ verfügbar ∩ nicht-defekt ∩ Halbtöne-Einbezug).
**Verworfene Alternative:** `startPending` + erneutes `beginPreparation` —
unnötiger asynchroner Zwischenschritt plus erneute Vorbereitung bereits
gecacheter Puffer. **Begründung:** `prepareRange` enumeriert stets den vollen
Bereich inkl. Schwarztasten und der Puffer-Cache hält alle Bereichstöne
(§6.2, architecture.md AA-7) — der gefilterte Vorrat ist ohne Vorbereitung
vollständig bekannt.

- **Präzedenzfälle:** Struktur nach S4 (Tonumfang-Wechsel: ein
  Konfigurationswechsel beendet ein laufendes Spiel und startet neu);
  Steuerelement-Muster nach REQ-063 (Constructor-Listener + Re-Sync des
  `checked`-Zustands im `render`).
- **Stopp bei jedem angewendeten Umschalter-Wechsel:** `engine.stopPlayback()`
  läuft bei jeder tatsächlichen Umschaltung (S4-Präzedenzfall: jeder
  tatsächliche Konfigurationswechsel stoppt die laufende Wiedergabe) — auch im
  freien Spiel, wo kein Spiel neu startet.
- **Unlock als Nutzergeste:** der Checkbox-Klick ist eine echte Nutzer-Geste;
  `unlock()` läuft synchron am Anfang des Handlers (wie `onRangeSelected`).
- **Deaktivierung rein im View (DD-4):** `button.disabled` ergibt sich als
  `isBlackKey(note) && !halftonesIncluded` — eine reine Render-Ableitung aus
  dem Sitzungszustand — kein eigener UI-Zustand; die Klasse `deactivated` ist
  bewusst verschieden von `unavailable` (REQ-020 AC2 bleibt bedienbar mit
  Meldung). Der Delegations-Handler verwirft Kontakte auf deaktivierten
  Tasten vor der Verfolgung (§9.3) — „keine Reaktion auf Zeigereingriff"
  (AC3) auch dann, wenn der native `disabled`-Zustand den bubbelnden
  `pointerdown` nicht unterdrückt.
- **No-op unmöglich:** das Flip-Muster — die Checkbox feuert `change` nur bei
  tatsächlicher Umschaltung; das programmatische Re-Sync (`checked` im
  `render`) feuert kein `change`-Ereignis.

### DD-12 — Statistik-Schema `version: 1` mit Reparatur statt Migration

**Entscheidung (REQ-069, E10):** der Bestand liegt als JSON
`{ version: 1, days: { [dateKey]: { total, correct } } }` unter dem Schlüssel
`gehoerbildung.statistik.v1` (Schema-Version im Key-Namensraum). **Fehlender/
beschädigter/älterer Bestand ⇒ als leer behandelt und beim nächsten Schreiben
vollständig überschrieben.**
**Verworfene Alternativen:** (a) best-effort-Mergen beschädigter Daten in ein
neues Schema — heilt keine Halbwahrheiten (ein beschädigter Bestand ist nicht
mehr wahrheitsgetreu rekonstruierbar) und kompliziert jede Schema-Erweiterung;
(b) Schema ohne Versionsfeld — ein späterer Wechsel wäre nicht entscheidbar,
statt still defekte Daten zu erweitern. Die „Migration" ist hier bewusst
einfach: Tageswerte sind verlorene Statistik, keine Bestandsdaten — ein
Reparaturpfad (leer + überschreiben) ist wahrheitsgemäßer als erratene
Konversionen. Ein zukünftiges Schema v2 lese v1 und schreibe v2 (einmalig,
explizit), statt beide Formate zu mischen.

### DD-13 — Tagesgrenze = lokale Zeitzone, Uhr injiziert

**Entscheidung (REQ-068/069, AA-8):** `localDateKey` formatiert
`YYYY-MM-DD` nach **lokaler** Zeitzone (nicht UTC) — der Nutzer versteht
„heute" als Ortszeit, und Mitternachts-Runden fallen auf den tatsächlich
erlebten Tag. Die Uhr (`clock: () => Date`) wird als Kern-Abhängigkeit
injiziert (Standard `new Date()`, Tests: `FakeClock`) — dieselbe DI-Disziplin
wie der Zufall (AA-4). **Verworfene Alternative:** UTC-Tage — für Nutzer in
UTC+X zeigt „gestern 23:30" dann auf den falschen Balken.

### DD-14 — Inline-Bestätigung statt `window.confirm` (Löschen-Knopf)

**Entscheidung (REQ-070 AC1, F4):** der Löschen-Knopf schaltet auf den
Kern-Zustand `statisticsClearPending = true` um; `renderStatistics` leitet
daraus Bestätigen/Abbrechen ab. **Verworfene Alternative:** `window.confirm`
— modaler Nativer Dialog ist in Playwright nur mit Dialog-Interzeptoren
steuerbar, mit `FakeAppView` gar nicht prüfbar, und bricht die DD-4-Disziplin
(„Feedback ist Zustandsattribut") — der Bestätigungszustand wäre in einem
Synchron-OS-Dialog versteckt statt als reine Render-Projektion. Nebenwirkung
keine: das Löschen selbst bleibt ein Kern-Aufruf (`statisticsStore.clear()`);
die Bestätigung ist bewusst ein Extra-Schritt, weil das Löschen zerstörerisch
ist — bewusster Gegensatz zum Abbrechen-Knopf (REQ-064 AC7/D3, kein Dialog).

### DD-15 — Speicherfehler: Meldung max. 1×/Sitzung, Spiel läuft weiter

**Entscheidung (REQ-069 AC4, NFR-007):** `error`-Resultate des
`StatisticsStore` verändert Maschine, Zähler oder Spielzustand nicht; der Kern
zeigt die Meldung `statisticsSaveFailed` höchstens **einmal pro Sitzung**
(Sitzungs-Flag im Kern, kein Zähler im View). **Verworfene Alternativen:**
(a) Meldung bei jedem fehlgeschlagenen `save` — bei Quota/Privatmodus würde
sie nach jeder Runde neu erscheinen und die Steuerung überlagern (Meldungs-
Bereich ist persistierend bis zur nächsten Meldung, §9.1); (b) stilles
Weiterlaufen — verletzt NFR-007 (kein stummer Datenverlust). Der Bestand im
SessionState bleibt wahrheitsgetreu für die Sitzung; nur die Persistenz ist
beeinträchtigt. Der Lesefehler beim Sitzungsstart (S5) behandelt den Bestand
als leer und meldet ebenfalls (einmalig).

### DD-16 — Wochenansicht: ISO-8601-Aggregation (G2, Nutzerentscheid 2026-11-01)

**Entscheidung (REQ-068, G2):** das Balkendiagramm zeigt **je Kalenderwoche**
zwei Balken — aggregiert aus den Tageswerten (`aggregateWeeks`). Die Woche
folgt ISO-8601 (Beginn Montag; die Woche mit dem ersten Donnerstag ist KW 1;
`isoWeek`/`weekKeyOfDateKey`), der Schlüssel nutzt das **Wochen-Jahr**
(„YYYY-Www"), damit Jahresrandtage der richtigen KW zugeordnet bleiben
(2027-01-01 → „2026-W53"). **Verworfene Alternativen:** (a) Tages-Balken —
wurde vom Nutzer überstimmt; (b) Kalender-Jahr statt Wochen-Jahr — würde den
31.12./1.1. in zwei künstliche „Halbwochen" desselben ISO-Wochenverbands
spalten; (c) Lokalisierung über `Intl.DateTimeFormat({ dateStyle })` mit
`week`-Option — in Browsern nicht flächendeckend verfügbar, daher eigene
reine Domänenfunktion (testbar ohne Intl-Abhängigkeit der Wochenlogik; die
Labels nutzen Intl nur für Datumsformatierung).

### DD-17 — 30-Tage-Fenster mit Pruning beim Speichern (G3, Nutzerentscheid 2026-11-01)

**Entscheidung (REQ-068 AC3, REQ-069 AC1):** Anzeige **und** Speicherbestand
umfassen die letzten 30 Tage inklusive des heutigen Tags; `pruneToWindow`
entfernt ältere Tageswerte — angewendet beim Laden (S5) und vor jedem
Schreiben (S8). **Verworfene Alternativen:** (a) nur Anzeige-Begrenzung — der
localStorage-Bestand würde unbegrenzt wachsen und könnte Anzeige/Speicher
auseinanderlaufen; (b) Pruning im Speicher-Adapter — würde Fensterlogik in
den localStorage-Kenner ziehen (nicht DOM-frei testbar); (c) Fenster im View
— doppelte Logik neben dem Kern. So bleibt das Fenster reine Domänenlogik
(eine Konstante `STATISTICS_WINDOW_DAYS`, testbar über die injizierte Uhr).
Die begrenzte Historie ist ein bewusster Trade-off des Nutzerentscheids:
ältere Werte sind nach Ablauf des Fensters endgültig verloren (das Löschen
REQ-070 bleibt davon unberührt).

### DD-18 — Referenzton als Ereigniswert, Sequenz-Auftrag statt separater Orders

**Entscheidung (Nutzerwunsch 2026-11-28, REQ-071, H1–H3):** Der Referenzton
ist ein reines **Sitzungsfeld** des App-Kerns (`referenceNote`, Standard
`null`), das der Maschine als **Ereigniswert** mit `gameStarted` und
`keyReleased` mitgereicht wird (DD-7-Muster — die Maschine bleibt
konfigurationsfrei und kennt keine Einstellungen). Der Zielton-Auftrag wird
mit aktivem Referenzton als **zweistellige Slot-Sequenz**
`[referenceNote, targetNote]` in **einem** `playNotes`-Auftrag übergeben:
eine Ablöse, ein Slot-Plan — der Referenzton belegt den ersten Slot und
endet exakt, wenn der Zielton beginnt (DD-1); es sind nie zwei Töne
gleichzeitig hörbar (REQ-022 AC3). **Verworfene Alternative:** zwei
getrennte Aufträge (Referenzton, dann Zielton) — abgelehnt, weil der erste
Auftrag den zweiten ablösen würde (der Zielton würde den Referenzton
abschneiden statt ihm zu folgen) und weil ein Übergang höchstens einen
Wiedergabe-Auftrag erzeugt (DD-5). Tasten-Aufträge (`attempt`) bleiben
immer einstellig — gedrückte Tasten erhalten keinen Referenzton (H1);
ohne Referenzton bleiben alle Aufträge einstellig wie vor REQ-071 (H2).
Rückfall bei Spielbarkeitsverlust über `pruneReference(pool)` an allen
Vorrats-Neuberechnungen (S4/S7/`handleNoteError`/Vorbereitungsabschluss;
H3) — bewusst ohne Zusatz-Meldung, da der auslösende Vorgang sich selbst
meldet (NFR-007).

### DD-19 — Tonquellen-Swap hinter der Engine: `NoteBufferLoader` statt Engine-Neubau (REQ-072, Nutzerwunsch 2026-11-29)

**Entscheidung:** Die Tondaten-Beschaffung wird hinter ein austauschbares
`NoteBufferLoader`-Interface gezogen (`loadBuffer(note, context)`); die
`WebAudioEngine` besitzt weiter Wiedergabe, Scheduling, Kontext-Lebenslinie
(iOS, §6.4) und Caching und tauscht nur den Loader (`setSoundSource`).

**Alternative verworfen — Engine-Neubau je Quelle:** ein zweiter
Engine-Typ (z. B. `SoundfontEngine`) würde die Kern-Verdrahtung brechen
(`onNoteError`-Handler registriert der Kern **einmal** im Konstruktor; ein
neues Engine-Objekt wäre unregistriert) oder einen Delegations-Adapter
erfordern — mehr Struktur ohne Mehrwert, da Wiedergabeverhalten und
Kontext-Behandlung identisch sind. Auch verworfen: `filePath` des
Katalogs über Data-URIs füttern (der Katalog kennt die Soundfont —
Verletzung der REQ-021-Rolle „einziger Konventions-Kenner" der gebündelten
Töne; der synchrone `filePath`-Vertrag passt nicht zum asynchronen
Skript-Load).

**Begründungen:**

- Der Skript-Load der Soundfont (Multi-MB, asynchron, Netzwerk) kollidiert
  mit dem synchronen `filePath`-Vertrag — ein eigener Loader mit
  Memoization des Skript-Loads ist der natürliche Ort; ein gecachter
  Fehlversuch fail-fast je weiterer Tonanfrage (REQ-020-Regel).
- Puffer-Cache und Fehlermarken sind **quellenbezogen**: `setSoundSource`
  leert beide — unter der alten Quelle defekte Töne werden rehabilitiert
  (AC3), ohne dass eine Invalidation-Logik den Kern berührt.
- Der AudioContext wird je `loadBuffer`-Aufruf übergeben: die Engine behält
  die Kontext-Lebenslinie (iOS-Ersetzung, §6.4) — ein `AudioBuffer` ist
  nicht kontextgebunden, laufende Dekodierungen auf dem alten Kontext
  schließen ab (bestehendes Verhalten).
- Parser ohne Skript-Ausführung: Marker-Schnitt + Schluss-Komma-Reparatur +
  `JSON.parse` — CSP-sicher (kein `eval`/`Function` der CDN-Antwort); die
  b-Vorzeichen-Tasten werden über die MIDI-Nummer auf die deutsche
  Kreuz-Schreibweise (A-3) abgebildet.
- Der Klang-Select folgt dem REQ-063-Muster (Re-Sync je Render, nicht
  persistiert); der Fluss S12 spiegelt S4 ohne Validierung (AC2).

---

## 11. Fehler- und Randfälle

| #   | Fall                                                                                                                                                                     | Verhalten                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Fehlende MP3 (Build-Zeit)**                                                                                                                                            | Datei fehlt ⇒ Ton existiert nicht im Manifest ⇒ nie wählbar, nie spielbar (REQ-020 AC2, REQ-030 AC3, AA-1). Build-Prüfung stützt OF-R2-1.                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2   | **Defekte MP3 (Laufzeit-Dekodierfehler)**                                                                                                                                | Vollmodus: `failedNotes` in `RangePreparation`; Lazy-Modus: `onNoteError`. Folgen: Meldung (NFR-007), Taste gesperrt (Druck → Meldung, kein Stummspiel), Ausschluss aus `playableNotes`. Defekter **Zielton** ⇒ Spielabbruch (`gameEnded`) + Meldung `gameAbortedTargetUnavailable`; Zähler bleiben.                                                                                                                                                                                                                                                    |
| 3   | **1-Ton-Umfang**                                                                                                                                                         | `validateRange` → `tooShort` (REQ-031 AC2, Begründung REQ-044 AC2); alte Einstellung bleibt wirksam (AC3). Degeneriert (Bereich formal ok, aber < 2 spielbare Töne — auch durch Halbtöne-Abwahl, REQ-066 AC5/E5): Kern-Guard verhindert Start mit Meldung `tooFewPlayableNotes`; eine offene Runde endet im freien Spiel, die Zähler bleiben (kein Reset ohne `gameStarted`).                                                                                                                                                                           |
| 4   | **Doppelklick / Re-Press**                                                                                                                                               | `pointerdown` je Kontakt genau einmal (REQ-013 AC2); schnelles erneutes Drücken = Ablöse + Neustart der Wiedergabe (REQ-022 AC1), im Spiel = neuer Versuch mit Tastenton allein (REQ-041 AC1, REQ-042 AC1). Loslassen bei offener Runde → Zielton erneut (REQ-042 AC2).                                                                                                                                                                                                                                                                                 |
| 5   | **Mehrfinger / „Akkord"**                                                                                                                                                | Jeder Kontakt eigener `pointerdown` (eigener Versuch); die Ablöse sorgt dafür, dass nur der zuletzt gedrückte Ton hörbar bleibt (REQ-022 AC3). Die Zielton-Wiederholung feuert erst, wenn der **letzte** gehaltene Kontakt gelöst wird (REQ-042 AC5, §9.3) — das Kern-Entscheidung erfolgt über den Rundenzustand, nicht über die Taste.                                                                                                                                                                                                                |
| 6   | **Sehr schnelles Loslassen (Auftrag noch im Dekodier-Puffer)**                                                                                                           | Akzeptierter Randfall (Nutzerentscheid 2026-10-31): löst die Zielton-Wiederholung einen Press-Auftrag ab, dessen Ton noch „play-when-ready" wartet (§6.2), wird der Tastenton übersprungen und nur der Zielton ertönt — die Ablöse gilt auch für ausstehende Aufträge (`orderRunId`-Check der Engine). Im Vollmodus (Standardbereich) ist der Puffer vordecodiert; der Fall betrifft Lazy-Modus bzw. erste Drucks.                                                                                                                                      |
| 7   | **Loslassen einer nicht verfügbaren Taste**                                                                                                                              | Der Druck zeigt die Meldung und registriert nichts (REQ-020 AC2); das Loslassen verhält sich wie jedes Loslassen — bei offener Runde ertönt der Zielton erneut (das Kern entscheidet über den Rundenzustand, REQ-042 AC5).                                                                                                                                                                                                                                                                                                                              |
| 8   | **Tab-Wechsel / AudioContext-Unterbrechung**                                                                                                                             | Kontext-Zeit friert bei `suspended`; geplante Slots bleiben relativ gültig; bei Rückkehr best-effort `resume()`, sonst stellt der nächste Nutzergeste-Handler (`unlock()`) wieder her; iOS-`interrupted` analog (§6.4).                                                                                                                                                                                                                                                                                                                                 |
| 9   | **Spielstart vor abgeschlossener Vorbereitung**                                                                                                                          | `startPending` — kein verlorener Klick, Start feuert nach Vorbereitung (§7 S4/S2).                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 10  | **Tonumfang-Wechsel während Vorbereitung**                                                                                                                               | Stale-Schutz über `preparationRunId` (§8); alter Resolve verworfen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 11  | **Scroll-Geste beginnt auf einer Taste**                                                                                                                                 | Der anfängliche `touch-action: pan-x`-Trade-off: einmaliger Ton/Versuch; der `pointercancel` der Scroll-Übernahme zählt als Loslassen des Kontakts (§9.3).                                                                                                                                                                                                                                                                                                                                                                                              |
| 12  | **Abbrechen während Vorbereitung/ausstehendem Start**                                                                                                                    | `startPending` wird verworfen, **bevor** der `gameEnded`-Dispatch rendert; die noch laufende Vorbereitung resolved später ohne Auto-Start — danach startet kein verzögerter Spielstart (D4/D6, REQ-064 AC8; S6).                                                                                                                                                                                                                                                                                                                                        |
| 13  | **Abbrechen ohne laufendes Spiel**                                                                                                                                       | Guard im Kern: `idle` ohne `startPending` ⇒ defensiver No-op — kein Dispatch, kein `stopPlayback` (S6). Ein Stopp ohne laufende Wiedergabe wäre ohnehin wirkungslos; der Guard hält die Ereignis-Historie sauber.                                                                                                                                                                                                                                                                                                                                       |
| 14  | **Halbtöne abgewählt ⇒ < 2 spielbare Töne**                                                                                                                              | Runde (falls offen) endet im freien Spiel; (Auto-)Start unterbleibt mit Meldung `tooFewPlayableNotes`; Zähler bleiben (kein Reset ohne `gameStarted`); REQ-031 unberührt (E5). Akzeptierter Randfall: `onNoteError` einer Schwarztaste bei Abwahl zeigt die bestehende Meldung — die Ursache (Dateifehler) bleibt wahrheitsgetreu.                                                                                                                                                                                                                      |
| 15  | **Speicherfehler beim Statistik-Schreiben**                                                                                                                              | `save` → `error` (Quota, privater Modus, deaktivierter Speicher): Meldung `statisticsSaveFailed` max. 1×/Sitzung (DD-15); Maschine/Zähler/Spiel unverändert (REQ-069 AC4); der SessionState-Bestand bleibt für die Sitzung gültig, nur die Persistenz schlägt fehl.                                                                                                                                                                                                                                                                                     |
| 16  | **Beschädigter/fremder Statistik-Bestand beim Laden**                                                                                                                    | `load` → `ok` mit **leerem** Bestand (DD-12): beschädigtes JSON, fremde `version`, unpassende Felder bzw. ungültige Tagestwerte werden ignoriert/geklemmt; beim nächsten `save` wird vollständig überschrieben. Keine Meldung für „Teile ignoriert" (Leeransicht genügt).                                                                                                                                                                                                                                                                               |
| 17  | **Löschen abgebrochen**                                                                                                                                                  | Abbrechen der Inline-Bestätigung (DD-14) kehrt ohne Aktion zurück: `statisticsClearPending = false`, Bestand unverändert, nichts gelöscht (REQ-070 AC1).                                                                                                                                                                                                                                                                                                                                                                                                |
| 18  | **Mitternachts-Tagwechsel während Runde**                                                                                                                                | Jede Runde zählt vollständig auf den Tag ihres **Starts**: der Kern merkt sich den Tages-Schlüssel der offenen Runde (`openRoundDateKey`, beim `roundStarted` gesetzt), und der `roundCorrect` landet auf genau diesem Tag — ein Treffer kurz nach Mitternacht gehört zur gestrigen Runde, die Folgerunde startet auf dem neuen Tag. Nur so bleibt die Tages-Invariante `correct ≤ total` erhalten (ein `roundCorrect` auf einem leeren neuen Tag würde `recordStatisticsEvent` werfen lassen); `localDateKey`/`clock()` weiterhin lokal (DD-13, AA-8). |
| 19  | **Statistik-Ansicht bei offener Runde**                                                                                                                                  | Öffnen/Schließen verändern nichts (S9): Maschine, Zähler, `startPending` unverändert; keine Wiedergabe-Interaktion. Ein Verlassen der App in der Ansicht beendet die Sitzung normal (REQ-056) — die Tageswerte sind bereits persistiert (S8).                                                                                                                                                                                                                                                                                                           |
| 20  | **Löschen während offener Runde, dann Treffer**                                                                                                                          | REQ-070 AC4 lässt die Runde offen und leert die Historie — der Tageswert des Runden-Starttags ist danach weg; ein späteres `roundCorrect` auf diesem Tag würde die Tages-Invariante `correct ≤ total` verletzen (Throw-Guard). Der Kern ergänzt deshalb den Starttag vor dem `roundCorrect` erneut (`roundStarted`-Nachtrag): die Runde hat stattgefunden (REQ-050) — der Tag erscheint wieder mit korrektem `total`/`correct`; Session-Zähler und Spielzustand bleiben unberührt (AC4). Test: §12.1 S10 (Backfill-Regression).                         |
| 21  | **Referenzton verliert die Spielbarkeit** (Bereichswechsel außerhalb des neuen Bereichs, Halbtöne-Abwahl, Dateifehler REQ-020, Vorbereitungsabschluss mit `failedNotes`) | Rückfall auf „Kein Referenzton" (`pruneReference`, H3/AC5); keine Zusatz-Meldung (der auslösende Vorgang meldet sich, NFR-007); das Select re-synchronisiert über den nächsten Header-Render; Zähler/Spielzustand unberührt (AC4). Akzeptierter Randfall: Referenzton = Zielton ⇒ derselbe Ton klingt zweimal in einer Sequenz (erster Slot = Referenzton) — fachlich gewollt (relativer Vergleich mit sich selbst).                                                                                                                                    |
| 22  | **Referenzton-Auswahl vor abgeschlossenem Vorbereitungsabschluss**                                                                                                       | der Vorrat ist leer ⇒ der defensiv-ablehnende Kern-Guard verwirft die Auswahl; die View hat alle Ton-Optionen deaktiviert (AC3-Muster), daher regulär unerreichbar; nach dem Vorbereitungsabschluss re-synchronisiert der Header die Optionen.                                                                                                                                                                                                                                                                                                          |
| 23  | **Soundfont-Quelle nicht ladbar (REQ-072 AC4)**                                                                                                                          | Netzwerk-/HTTP-/Parse-Fehler des Instrument-Skripts ⇒ `SoundfontUnavailableError` je Ton; die Engine meldet einmal je Quelle (`onSoundSourceError`, Latch) ⇒ Meldung `soundfontUnavailable` (NFR-007), die je-Ton-Meldungen werden unterdrückt, die Töne bleiben aus dem Vorrat entfernt; ein späterer Quellwechsel resettet den Latch und meldet erneut. Einzelne Töne außerhalb der Keyrange (A0–C8) bleiben je-Ton-Fehler (REQ-020 AC2).                                                                                                             |
| 24  | **Klangquellen-Wechsel während offener Runde / laufender Wiedergabe / Vorbereitung**                                                                                     | wie S4: `gameEnded` (Zwischenstand = freies Spiel), `startPending` erhalten/gesetzt, `stopPlayback` (DD-10), Loader-Swap leert Puffer-Cache + Fehlermarken (Rehabilitation, AC3), erneute Vorbereitung; Abschluss löst `startPending` mit dem neu berechneten Vorrat auf (A-11-Muster). Identische Auswahl ist ein No-op.                                                                                                                                                                                                                               |

---

## 12. Teststrategie

### 12.1 Einheitstests (Vitest, DOM- und Audio-frei) — falsifizieren das Kern-Design

- **music/note:** MIDI-Abbildung (C4=60, F3=53, H4=71), genau 12 Namen,
  Ordnung, enharmonische Namen existieren nicht; Schwarz-/Weiß-Klassifikation
  `isBlackKey` (5 Schwarztasten true, 7 weiße false) + `BLACK_NOTE_NAMES`
  (Größe 5) — REQ-066, A-3/AA-1.
- **music/pitch-range:** F3–F4 = 13 Töne inkl. Grenztönen; F4–F3 →
  `lowerAboveUpper`; F3–F3 → `tooShort`; `DEFAULT_RANGE` = F3–F4.
- **game/game-machine:** jede Zeile der Übergangstabelle (§4.5) als Test mit
  fest injiziertem Zufall; Kern-Assertions: Erstversuch-Regel (A-10 —
  `retry`-Treffer erzeugt **kein** `roundCorrect`), Feedback-Attribute,
  Folgeton ≠ vorheriger (bei notePool-Größe 2 deterministisch),
  Effekt-Reihenfolge (z. B. `roundCorrect` vor `roundStarted`), Lösen im
  freien Spiel ⇒ genau `[{ kind: 'stopPlayback' }]` ohne Zustandsänderung
  (REQ-065 AC2, D10), Lösen in offener Runde ⇒ `playNotes([targetNote])`;
  Vorrats-Regression REQ-066: `gameStarted` mit weiß-only-Pool zieht Zieltöne
  ausschließlich aus dem Pool und speichert ihn unverändert
  (Maschine unverändert, DD-7).
- **counters:** Ereignisströme; Invariante `correct ≤ total` an jedem
  Zwischenschritt; Fehlversuch ändert nichts; Quote `null` bei 0.
- **statistics (§5.1):** `localDateKey` über `FakeClock` (lokale Tagesgrenze —
  Mitternacht, UTC-Offset-Andersfälle; DD-13/AA-8); `recordStatisticsEvent`
  spiegelt die REQ-050/051-Effekte (`roundStarted` ⇒ `total + 1`,
  `roundCorrect` ⇒ `correct + 1`), gibt unveränderlich neue Werte zurück und
  bewacht `correct ≤ total` je Tag; `sortDays` sortiert aufsteigend;
  **Fenster (DD-17):** `pruneToWindow` hält genau 30 Tage inklusive heutigem
  Tag (Grenztage inklusive/exklusiv), ohne Mutation des Eingabewerts;
  **Wochen (DD-16):** `isoWeek`/`weekKeyOfDateKey` (Montagstart,
  Wochen-Jahr — 2027-01-01 ⇒ 2026-W53), `aggregateWeeks` summiert je ISO-Woche
  und erzeugt keine Wochen ohne Daten; Validierung/Laden: unbekannte oder
  nicht-kalendrische Schlüssel, keine-Zahlen, `correct > total`, Null-Tage
  ⇒ ignoriert/geklampft (DD-12).
- **core (AppCore mit `FakeAudioEngine` + `FakeAppView` + `FakeStatisticsStore` +
  `FakeClock`):** Flüsse S1–S10,
  Ablöse-Aufruf-Sequenzen, `startPending`, Stale-Vorbereitung, defekter
  Zielton-Abbruch, Meldungsschlüssel (inkl. REQ-031-Gründe), `noteUnavailable`,
  Abbruch-Regeln (REQ-064: Zähler unverändert, `startPending` verworfen,
  danach kein Auto-Start, defensiver No-op im freien Spiel), Lösen im
  freien Spiel (`stopPlayback`-Effekt; Druck + sofortiges Lösen erzeugt
  keinen zusätzlichen Auftrag, REQ-065 AC2/AC3), Halbtöne-Umschalter
  (REQ-066, E1–E5) und Referenzton (REQ-071, H1–H5): Standardzustand
  „Kein Referenzton" (`null`), Auswahl spielt `[Referenzton, Zielton]` beim
  Start und bei der Loslassen-Wiederholung, Tasten-Aufträge bleiben
  einstellig (H1), identische Auswahl ist ein No-op, Auswahl außerhalb des
  Vorrats wird abgewiesen (AC3), Wechsel verändert keinen Zähler/Spielzustand/
  Wiedergabe (AC4), Rückfall bei Vorratsverlust über Bereichswechsel/
  Halbtöne-Abwahl/`emitNoteError`/`failedNotes` (AC5/H3); Halbtöne-Umschalter
  (REQ-066, E1–E5): Standardzustand `true` mit 13 spielbaren Tönen,
  Idle-Umschaltung filtert zentral ohne Start (`stopPlayback` trotzdem,
  Unlock als Nutzergeste), Umschaltung bei offener Runde startet automatisch
  neu mit dem gefilterten Vorrat (Zähler-Reset über `gameStarted`),
  Start-Schutz bei < 2 spielbaren Tönen (kein Zähler-Reset), Umschaltung
  während Vorbereitung (Abschluss rechnet über denselben Filter und löst
  `startPending` mit dem gefilterten Vorrat auf), Wieder-Einschalten stellt
  den vollen Vorrat wieder her. **Klangquelle (REQ-072, S12):** Standard
  `null` (gebündelte Töne), Wechsel stoppt + setzt die Vorbereitung neu,
  Auto-Start bei offener Runde nach dem Abschluss (AC2), Rehabilitation
  quellenbezogener Fehlermarken (AC3), Quell-Ausfall ⇒ einmal
  `soundfontUnavailable` + Unterdrückung der je-Ton-Meldungen bei
  erhaltenen Ausschlüssen (AC4), Latch-Reset je Quellwechsel, identische
  Auswahl/`''`-Normalisierung als No-op; **Soundfont-Loader (DD-19):**
  Parser-Tabelle Tasten → MIDI-Nummern (A0=21, Db4=61, Bb4=70, C8=108),
  Kopfzeilen/Schluss-Komma toleriert, fehlender Marker/leere Samples ⇒
  `SoundfontUnavailableError`; Skript-Load gecacht (Fail-fast),
  Data-URI-Dekodierung über den gegebenen Kontext. **Statistik-Flüsse (v0.7):** S8 — nach
  `roundStarted`/`roundCorrect`-Effekten wird exakt einmal
  `recordStatisticsEvent + pruneToWindow + save` ausgeführt (freies Spiel
  schreibt nichts, F6; ältere Tage fallen aus dem Fenster, DD-17); S9 — `onStatisticsToggled`/`onStatisticsBack`
  flips `statisticsVisible` ohne jeden Maschinen-Dispatch/Zähler-Einfluss
  (Session-Invarianz, REQ-067 AC2) und wechselt zwischen `renderStatistics`
  (offen) und `renderStatistics` + `renderHeader` (Rückkehr); `renderKeyboard`
  bleibt aus (DOM-Stabilität, §7.3 S9); S10 — Löschen nur nach
  `onStatisticsClearConfirmed` (`clear`-Aufruf, danach leerer Bestand +
  `renderStatistics`), Abbruch löscht nichts, Session-Zähler unberührt
  (REQ-070 AC4); Backfill-Regression: nach Löschen bei offener Runde erzeugt
  der nächste Erstversuch-Treffer keinen Throw und rekonstruiert den Starttag
  (§11 Fall 20); S5 — Laden beim Sitzungsstart, `error` ⇒ leerer Bestand +
  Meldung; DD-15 — `save`-Fehler ⇒ `statisticsSaveFailed` genau einmal,
  auch bei mehreren Fehlversuchen; keine Meldung im Erfolgsfall.

**Fakes:** `FakeAudioEngine` zeichnet `playNotes`/`stopPlayback`/`unlock`-
Aufrufe auf (Stop-Zähler `stopPlaybackCalls`); `FakeAppView` zeichnet render-/
`showMessage`-Aufrufe auf; `FakeStatisticsStore` hält den Bestand im Speicher,
zeichnet `load`/`save`/`clear`-Aufrufe auf und lässt sich in einen
Fehlermodus schalten (`failNextSave`/`failLoad`) — DD-15-Fälle testbar;
`FakeClock` liefert einen fest einstellbaren Zeitpunkt (Tagesgrenze DD-13).
Alle leben in `tests/` — die Verträge dazu stehen
in `core/types.ts`. Der DEV-Test-Adapter (`src/testing/test-adapter.ts`)
exponiert neben dem bisherigen `playedOrders` zusätzlich einen `stopCount`-
Zähler auf `window.__earTrainingTestAdapter` — bestehende `playedOrders`-
Konsumenten bleiben unverändert nutzbar.

### 12.2 E2E (Playwright, kurze Fahrten)

Test-Modus-Hook: `?test=1` nur in DEV/Preview-Builds (`import.meta.env.DEV`)
aktiv — setzt einen seeded Zufall (deterministische Zieltonfolge) und ersetzt
die Audio-Engine durch den Fake (audiofreie Assertions, architecture.md §10);
das Produktions-Bundle bleibt unverändert. Playwright erzeugt pro Test einen
isolierten Browser-Kontext — das localStorage startet per Test leer
(isolierte Statistik-Bestände); Statistik-spezifische Fahrten können vorab
gezielt Seed-Einträge setzen.

Kurzfahrten (Chromium):

1. Laden: 13 Tasten für F3–F4 (8 weiß + 5 schwarz), Zähler 0/0, Beschriftung
   sichtbar (REQ-010/035/062).
2. Spielstart: Zähler 0/1; falscher Druck → Feedback „Verfehlt“, Zähler 0/1;
   richtiger Druck (Zielton aus Test-Modus bekannt) → Zähler 1/2 (REQ-040…047).
3. Retry-Kette: erst falsch, dann richtig ⇒ „richtig“ bleibt an den
   Erstversuch gebunden (A-10/REQ-051).
4. Tonumfang-Wechsel während Runde: Tastaturzählung ändert sich sofort,
   Zähler-Reset + erste Runde des neuen Spiels (REQ-032 AC2).
5. Ungültiger Umfang (F4–F3 bzw. 1 Ton): Meldung, alte Einstellung bleibt
   (REQ-031 AC1–AC3).
6. Reload: Zähler 0/0, F3–F4 (REQ-056 AC1, REQ-035 AC1).
7. Touch-Emulation (Pointer): Antippen spielt; gehaltener Finger kein Repeat
   (REQ-013); Loslassen des Kontakts wiederholt den Zielton (REQ-042);
   PWA-Smoke: Manifest verlinkt, SW registriert (REQ-002).
8. Abbrechen-Knopf (REQ-064): beim Laden (`idle`) deaktiviert, nach dem
   Start aktiviert; Fehlversuch → Feedback sichtbar; Abbrechen → Feedback
   gelöscht, Zähler unverändert, Button wieder deaktiviert; ein anschließender
   Tastendruck spielt im freien Spiel, ohne eine neue Runde zu starten
   („insgesamt“ bleibt).
9. Freies Halten/Loslassen (REQ-065): `pointerdown` → genau **ein** Auftrag;
   `pointerup` → `stopCount` steigt, **ohne** neuen Auftrag (D8/D10);
   Regression offene Runde: Druck + Lösen liefern weiterhin
   `[Tastenton]` dann `[Zielton]` (REQ-042, D9).
10. Halbtöne-Umschalter (REQ-066): Checkbox sichtbar, angehakt, deutsche
    Beschriftung, 13 Tasten aktiv; Abwahl deaktiviert und dimmt die fünf
    Schwarztasten (dargestellt, `deactivated`, nicht bedienbar — kein
    Wiedergabe-Auftrag und keine Meldung bei Betätigungsversuch), weiße
    Tasten bleiben spielbar;
    Umschaltung während der Runde: Feedback gelöscht, Zähler-Reset + neue
    Runde, Ziehung nur aus weißen Tönen; Wieder-Einschalten aktiviert die
    Schwarztasten wieder; Reload setzt die Checkbox auf eingeschaltet zurück
    (REQ-056, Session-only).
11. Statistik-Ansicht öffnen/schließen (REQ-067): Statistik-Knopf sichtbar,
    deutsche Beschriftung; Öffnen zeigt die Ansicht (Titel, Rückkehr-,
    Löschen-Knopf), Rückkehr-Knopf kehrt zur Hauptansicht zurück; eine vor
    dem Öffnen gestartete offene Runde bleibt nach Rückkehr unverändert
    offen (Zähler/Feedback unverändert — Session-Invarianz, REQ-067 AC2).
12. Balkendiagramm + Persistenz (REQ-068/069): nach Spielstart und
    Erstversuch-Treffer zeigt die Ansicht eine Wochengruppe mit zwei Balken
    („richtig erkannt" 1, „insgesamt" 2), deutscher Wochenbeschriftung
    („KW …", Kalenderwochen-aria-label) und Zeitraum; Leeransicht ohne
    Bestand (Meldung statt leerem Diagramm, F7); Reload ⇒ Werte bleiben
    (REQ-069 AC2).
13. Löschen mit Bestätigung (REQ-070): Löschen-Knopf zeigt Inline-Bestätigung;
    Abbrechen löscht nichts; Bestätigen ⇒ Leeransicht, Session-Zähler
    unverändert; Reload ⇒ Bestand bleibt leer (dauerhaft, REQ-070 AC2).
14. Referenzton (REQ-071): Select sichtbar, Standard „Kein Referenzton"
    (einstellige Zielton-Aufträge, H2); aktiver Referenzton geht dem Zielton
    beim Start und bei der Loslassen-Wiederholung voraus, Tastendruck bleibt
    einstellig (H1, AC2); Wechsel während der Runde wirkt auf die nächste
    Wiederholung ohne Zähler-Einfluss (AC4); Bereichswechsel außerhalb des
    Referenztons und Halbtöne-Abwahl einer Schwarztasten-Referenz
    re-synchronisieren das Select auf „Kein Referenzton" (AC5, H3); Reload
    setzt „Kein Referenzton" zurück (AC1, REQ-056).
15. Klangquelle (REQ-072): Klang-Select zeigt „Eigene Töne" als Standard;
    die eigentliche Umschalt-Fahrt bleibt bewusst **einer manuellen
    Verifikation** vorbehalten (§12.3) — sie lädt Laufzeit-Daten von einem
    externen CDN (flaky in CI); der Dom-Select folgt dem REQ-063-Muster der
    übrigen Selects und wird per Unit-Tests (S12, §12.1) falsifiziert.

### 12.3 Manuelle/gerätebezogene Verifikation (nicht automatisierbar)

- NFR-002-Latenz im Vollmodus auf durchschnittlichen Endgeräten (Desktop +
  Android/iOS), Unlock-Verhalten nach Frischladen, Scroll-Ergonomie (NFR-004)
  im Landscape. Vorbehalt OF-A-6: zeigen sich Latenz-/Stabilitätsprobleme, ist
  Howler.js hinter der `AudioEngine`-Schnittstelle der definierte Rückfall.

### 12.4 Verifikationsplan (schmale Befehle, die das Design falsifizieren)

| Befehl          | Falsifiziert                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run build` | tsc (strict) + Vite-Build inkl. Manifest-Erzeugung; schlägt fehl bei Konventions-/Doppelbelegungsverstößen der MP3-Namen (OF-R2-1-Bestätigung, sobald reale Dateien vorliegen) |
| `npm run test`  | Vitest-Einheitstests — Übergangstabelle, Erstversuch-Regel, Zählregeln, Validierung, Kern-Flüsse mit Fakes                                                                     |
| `npm run e2e`   | Playwright-Kurzfahrten — S1–S10, Session-Reset, Pointer-Verhalten, Statistik-Ansicht/-Persistenz/-Löschen                                                                      |

---

## 13. Traceability — Anforderungen ↔ Design

| Anforderung                                                                                     | Design-Verortung                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REQ-001 (Browser)                                                                               | §3 Struktur/Einstieg, §12 (E2E)                                                                                                                                                                                                    |
| REQ-002 (PWA, Soll)                                                                             | §3.3 (PWA-Registrierung), DD-9; Details in architecture.md §8/D2                                                                                                                                                                   |
| REQ-010 (Tastatur-Darstellung)                                                                  | §9.2 (Anordnung weiß/schwarz)                                                                                                                                                                                                      |
| REQ-011 (Tastendruck spielt MP3)                                                                | §7 S1/S3, §6.2                                                                                                                                                                                                                     |
| REQ-012 (Tastaturgröße folgt Umfang)                                                            | §9.2 (Breiten-/Wachstumsregel), §7 S4                                                                                                                                                                                              |
| REQ-013 (Maus/Touch, kein Doppel-Feuer)                                                         | §9.3 (Pointer Events, `touch-action`)                                                                                                                                                                                              |
| REQ-020 (MP3 je Ton; fehlende gemeldet)                                                         | §4.3 (Manifest), §6.1 (`failedNotes`, `onNoteError`), §11 (1–2)                                                                                                                                                                    |
| REQ-021 (Zuordnung Datei ↔ Ton)                                                                 | §4.3 (einziger Konventions-Kenner: NoteCatalog + Build-Skript)                                                                                                                                                                     |
| REQ-022 (Ablöse, keine Überlagerung)                                                            | §6.2 (Ablöse + Slots), §8, DD-1/DD-5                                                                                                                                                                                               |
| REQ-030 (Tonumfang einstellbar)                                                                 | §4.2, §7 S4 (Auswahl = Manifest-Töne, AA-1)                                                                                                                                                                                        |
| REQ-031 (Validierung)                                                                           | §4.2 (`validateRange`), §7 S4, §11 (3)                                                                                                                                                                                             |
| REQ-032 (sofortige Anpassung; Wechsel → neues Spiel)                                            | §7 S4 (2./3. Schritt), §8, DD-6                                                                                                                                                                                                    |
| REQ-033 (Zufallsbereich des Spiels)                                                             | §4.4 (`notePool` = Bereich ∩ verfügbar, gleichverteilt)                                                                                                                                                                            |
| REQ-035 (Standard F3–F4)                                                                        | §4.2 (`DEFAULT_RANGE`), §7 S5                                                                                                                                                                                                      |
| REQ-040 (Zufälliger Zielton, keine Hervorhebung)                                                | §4.5 (gameStarted), §9.2 (strukturell keine Hervorhebung)                                                                                                                                                                          |
| REQ-041 (Versuche)                                                                              | §4.5 (`attempt` je Zustand), §8 (auch während Wiedergabe, AA-2)                                                                                                                                                                    |
| REQ-042 (Tastenton-Priorität beim Drücken, Zielton beim Loslassen — Nutzerentscheid 2026-10-31) | §4.4/§4.5 (`keyReleased`, einstellige Aufträge), §6.2 (Ablöse auch beim Loslassen; Slots brach), §7 S3, §9.3 (Release-Erkennung), §11 (6–7)                                                                                        |
| REQ-043 (Bewertung, Erstversuch-Regel, rein visuell)                                            | §4.4 (Zustandstyp, A-10), §9.4 (Feedback), DD-4                                                                                                                                                                                    |
| REQ-044 (neue Runde, anderer Zielton)                                                           | §4.4 (Ziehung ≠ vorheriger), §4.5                                                                                                                                                                                                  |
| REQ-045 (Retry bis richtig)                                                                     | §4.5 (`retry`-Übergänge)                                                                                                                                                                                                           |
| REQ-047 (Spielstart per Button)                                                                 | §7 S2, §4.5 (`gameStarted`-Effekte), §9.4 (Button-Label)                                                                                                                                                                           |
| REQ-050/051 (Zähler)                                                                            | §5 (`advanceCounters`, Ereignis-Regeln), §4.5 (Effekte)                                                                                                                                                                            |
| REQ-052 (Zähler-Anzeige)                                                                        | §9.1/§9.4 (feste Kopfzeile, unmittelbare Updates)                                                                                                                                                                                  |
| REQ-053 (Quote, Kann)                                                                           | §5 (`accuracyPercentage`, Neutral-Element)                                                                                                                                                                                         |
| REQ-056 (Session-only)                                                                          | §5 (präzisiert: Ausnahme Statistik REQ-069), §7.1, §12.2 (6)                                                                                                                                                                       |
| REQ-060 (Deutsch) / NFR-007 (Meldungen)                                                         | §7.2 (`MessageKey`), §9.4, `ui/texts.ts`                                                                                                                                                                                           |
| REQ-061 (responsive, Scroll, Landscape)                                                         | §9.1/§9.2 (overflow, Mindestbreite)                                                                                                                                                                                                |
| REQ-062/063 (Beschriftung/Toggle)                                                               | §9.2, §7.3 (`labelsVisible`)                                                                                                                                                                                                       |
| REQ-064 (Spiel abbrechen per Schaltfläche — Nutzerwunsch 2026-10-31)                            | §7.2 (`onGameAbort`), §7.3 S6, §8 (Abbruch-Zeilen), §9.1/§9.4 (`#game-abort`, D1/D2), §11 (12–13), DD-10                                                                                                                           |
| REQ-065 (Halten und Loslassen im freien Spiel — Nutzerwunsch 2026-10-31)                        | §4.4/§4.5 (`stopPlayback`-Effekt), §6.2 (D8), §7.3 S1/S3, §8, §9.3 (Release-Erkennung), DD-10                                                                                                                                      |
| REQ-066 (Halbtöne einbeziehbar/abwählbar — Nutzerwunsch 2026-10-31)                             | §4.1 (`isBlackKey`), §7.1 (`halftonesIncluded`), §7.2 (`onHalftonesToggled`), §7.3 S7, §8 (Umschalter-Zeilen), §9.1/§9.2 (Checkbox, deaktivierte Schwarztasten), §11 (3, 14), §12 (Unit + E2E), DD-11                              |
| REQ-067 (Statistik-Ansicht per Knopf — Nutzerwunsch 2026-11-01)                                 | §7.1 (`statisticsVisible`), §7.2 (`onStatisticsToggled`/`onStatisticsBack`), §7.3 S9, §9.1/§9.5, §12 (Unit + E2E 11), DD-14 (Ansicht statt Popup: §9.5)                                                                            |
| REQ-068 (Balkendiagramm Wochenansicht, 30-Tage-Fenster — Nutzerwunsch 2026-11-01, G2/G3)        | §5.1 (`StatisticsWeek`/`aggregateWeeks`/`pruneToWindow`/`localDateKey`), §9.5 (DOM/SVG-Balken, Wochenlabels, Leeransicht), §12 (statistics-Unit, E2E 12), DD-16/DD-17                                                              |
| REQ-069 (Persistenz im Browser — Nutzerwunsch 2026-11-01)                                       | §5.1/§5.2 (Vertrag + `LocalStatisticsStore`), §7.3 S5/S8, §11 (15–16), §12 (Unit + E2E 12), DD-12/DD-13/DD-15                                                                                                                      |
| REQ-070 (Löschen mit Bestätigung — Nutzerwunsch 2026-11-01)                                     | §5.2 (`clear`), §7.1 (`statisticsClearPending`), §7.2 (`onStatisticsClearRequested`/`Confirmed`/`Cancelled`), §7.3 S10, §9.5 (Inline-Bestätigung), §11 (17), §12 (E2E 13), DD-14                                                   |
| REQ-072 (Klangquelle: Soundfont — Nutzerwunsch 2026-11-29)                                      | §6.1 (`NoteBufferLoader`, `setSoundSource`/`onSoundSourceError`), §6.5 (Tonquellen-Wechsel), §7.1 (`soundSourceId`), §7.2 (`onSoundSourceSelected`, `soundfontUnavailable`), §7.3 S12, §9.1 (Klang-Select), §11, §12 (Unit), DD-19 |
| NFR-001 (Browser-Matrix)                                                                        | §12.2 (Chromium-E2E) + §12.3 (manuell übrige Ziele)                                                                                                                                                                                |
| NFR-002 (≤ 200 ms)                                                                              | §6.2/§6.3 (Vor-Dekodierung, DD-2), §12.3                                                                                                                                                                                           |
| NFR-003 (Offline, Kann)                                                                         | §4.3/DD-9 (Precache der Assets), architecture.md §8                                                                                                                                                                                |
| NFR-004 (Touch-Ergonomie)                                                                       | §9.2 (44 px, Scroll statt Verkleinern), §12.3                                                                                                                                                                                      |
| NFR-005 (autark zur Laufzeit)                                                                   | §3 (kein Laufzeit-Netzwerk außer statische Assets aus dem Precache), §5.2 (Persistenz nur browserlokal — kein Server, kein Konto), §7.2; bewusste Ausnahme REQ-072 (§6.5, DD-19)                                                   |
| NFR-006 (Tondaten erweiterbar)                                                                  | §4.3 (Manifest-Regeneration), DD-9                                                                                                                                                                                                 |
| NFR-007 (verständliche deutsche Meldungen)                                                      | §7.2, §9.4, §11                                                                                                                                                                                                                    |

---

## 14. Synchronisation der Doku-Trilogie und offene Punkte

- **requirements.md v1.0 bleibt Quelle des erwarteten Verhaltens** (neu
  v1.0: REQ-072 — Klangquelle/Soundfont, Nutzerwunsch 2026-11-29; NFR-005
  mit dokumentierter Ausnahme, Konsistenz-Check §8); dieses
  Design erzeugt keine neuen Anforderungen. Die Annahmen A-2, A-3, A-10, A-11,
  A-12 und AA-1…AA-4 aus architecture.md §13.1 sind übernommen; **A-4 (und
  OF-5) sind durch den Nutzerentscheid 2026-10-31 überholt** (REQ-042:
  Tastenton-Priorität beim Drücken, Zielton beim Loslassen — kein
  Zielton-Vergleich mehr); **OF-7/A-6 sind teilweise überholt** (Nutzerwunsch
  2026-11-01: die Statistik-Daten sind die ausdrückliche Ausnahme der
  Session-Regel, REQ-069). AA-2 ist in §8 präzisiert (Ablöse in beide
  Richtungen: Drücken und Loslassen); die **Nutzerentscheidungen D1–D10**
  (requirements.md §3.3: Abbrechen-Knopf REQ-064, Halten/Loslassen im freien
  Spiel REQ-065, Monophonie ohne Polyphonie) sind als Arbeitsentscheidungen
  übernommen (D10 konkretisiert DD-10); die **Entscheidungen E1–E8**
  (requirements.md §3.4: Halbtöne-Umschalter REQ-066) sind als
  Arbeitsentscheidungen übernommen (E2–E4 konkretisieren §7.3 S7/DD-11); die
  **Entscheidungen F1–F8** (requirements.md §3.5, Nutzerwunsch 2026-11-01:
  Statistik REQ-067–070) sind als Arbeitsentscheidungen übernommen — F4 DD-14,
  F6 §5.1/S8, F7 §9.5 — und der **Nutzerentscheid G1–G4** (requirements.md
  §3.6, 2026-11-01) schließt die offenen Fragen: G2 (Wochenansicht) →
  §5.1/§9.5/DD-16, G3 (30-Tage-Fenster) → §5.1/S5/S8/DD-17, G4 (localStorage
  bestätigt) → §5.2/E10, G1 (integrierte Ansicht bestätigt) → §9.5/E11; die
  **Entscheidungen H1–H5** (requirements.md §3.7, Nutzerwunsch 2026-11-28:
  Referenzton REQ-071) sind als Arbeitsentscheidungen übernommen — H1
  (nur vor dem Zielton) → §4.4/§7.3 S11, H2 (Standard „Kein Referenzton") →
  §7.1/§9.1, H3 (Rückfall bei Spielbarkeitsverlust) → §7.3 S11/DD-18, H5
  (Testabdeckung) → §12; der **Nutzerwunsch 2026-11-29** (Klangquelle
  REQ-072) ist als Soll-Anforderung übernommen — §6.1/§6.5, S12, DD-19,
  NFR-005-Ausnahme (requirements.md §8).
- **architecture.md v1.1** gleicht S12 (Klangquellen-Fluss REQ-072) und §6/§9 an den
  Nutzerwunsch 2026-11-29 an; **v1.0** gleicht S2/S3, S11 (Referenzton-Fluss), §6 und §14 an den
  Nutzerwunsch 2026-11-28 an; v0.9 annotiert E10/E11 als nutzerbestätigt, ergänzt E13
  (Wochenansicht + 30-Tage-Fenster), schließt OF-A-7 und gleicht S5/S8/§8/§9
  an; architecture.md v0.8 ergänzte die Statistik-Komponenten (Statistik-Verlauf,
  Statistik-Speicher, Statistik-Ansicht), die Flüsse S8–S10, das Datenmodell mit
  Schema-Version, E10–E12, AA-8 und OF-A-7; die früheren Erweiterungen (v0.7:
  S7/AA-7; v0.6: S1/S3/S6, AA-5/AA-6) bleiben unverändert. Die Code-Level-
  Entscheidungen dazu trifft dieses Design (§3.1, §5.1/§5.2, §7.1/§7.2/§7.3
  S8–S10, §9.1/§9.5, DD-12–DD-15).
- **Künftige Implementierung nutzt englische Identifikatoren** (Nutzeranforderung
  2026-10-31, DD-8 revidiert): Anforderungen/Architektur benennen Fachbegriffe
  deutsch („Zielton“, „Tonumfang“, „Zähler“) — die Zuordnung zu Code-Namen
  (`targetNote`, `PitchRange`, `CounterState` u. a.) leistet dieses Dokument
  über §4–§7 und die Traceability-Tabelle; die Nachbar-Dokumente selbst sind
  davon nicht berührt.
- **Offene Punkte (fortgeführt, nicht blockierend):**

| ID              | Punkt                                                                  | Status im Design                                                                                                                                                               |
| --------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| OF-R2-1         | MP3-Benennung & deutsche Notennamen anhand realer Dateien verifizieren | Build-Skript prüft Konvention/Doppelbelegung (DD-9); `npm run build` bestätigt sie, sobald Dateien in `public/assets/` liegen; Abweichung ⇒ REQ-021/A-2/A-3 anpassen           |
| OF-R3-1         | Offene Statistik-Nutzerfragen bestätigen (requirements.md §3.5/§9)     | Defaults F1/F2/F3/F5 hier umgesetzt (Ansicht statt Popup §9.5, Tages-Balken §5.1, unbegrenzt aufsteigend, localStorage §5.2/DD-12); Nutzerabweichung ⇒ §5.1/§5.2/§9.5 anpassen |
| OF-A-3          | Gesamtbereich der Tondaten                                             | ergibt sich aus dem Manifest; Design ist davon unabhängig (DD-2-Schwellwert relativ zur Manifestgröße)                                                                         |
| OF-A-6          | Rückfalloption Audio-Library (Howler.js)                               | `AudioEngine`-Schnittstelle hält die Austauschstelle offen; nur bei Gerätetest-Problemen aktivieren (§12.3)                                                                    |
| OF-A-5          | Physische Tastatur                                                     | out of scope (nur Maus/Touch gemäß Scope)                                                                                                                                      |
| OF-A-2 / OF-A-4 | Pausenlänge / Lazy-Schwellwert                                         | **hier entschieden** (DD-1: 0,4 s; DD-2: 24 Töne)                                                                                                                              |

---

## 15. Änderungshistorie

| Version | Datum      | Änderung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1     | 2026-10-31 | Erstfassung (Entwurf — zur Freigabe vorgelegt) auf Basis `doc/requirements.md` v0.3 und `doc/architecture.md` v0.4: Modul-/Dateiaufteilung, Wertetypen (Note/PitchRange/Manifest), Spiel-Zustandsmaschine mit Übergangstabelle und Effekt-/Ereignis-Diskriminanten, Audio-Engine-Vertrag (Ablöse, Slot-Sequenz, Vor-Dekodierung, Unlock, Fehler), Konkurrenz-/Abbruch-/Stale-Regeln, Zählermodell, UI-Struktur, DESIGN-DECISIONS DD-1…DD-9 inkl. OF-A-2 (0,4 s) und OF-A-4 (24 Töne), Fehler-/Randfälle, Teststrategie mit Verifikationsplan, Traceability und Sync-Abschnitt.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 0.2     | 2026-10-31 | **Nutzeranforderung: englische Code-Identifikatoren + Mermaid-Diagramme.** (1) Alle Code-Identifikatoren (Module, Dateinamen, Typen, Funktionen, Konstanten, DOM-IDs/Klassen) auf Englisch umgestellt — z. B. `reduziereSpielzustand` → `reduceGameState`, `spieleToene` → `playNotes`, `bereichVorbereiten` → `prepareRange`, `spielbareToene` → `playableNotes`, `SEQUENZ_ABSTAND_S` → `SEQUENCE_GAP_SECONDS`, `LAZY_SCHWELLWERF` → `LAZY_DECODE_THRESHOLD`, `TonKatalog` → `NoteCatalog`, `Spielzustand` → `GameState` (`idle`/`firstAttempt`/`retry`), `MeldungsSchluessel` → `MessageKey`, `fuehreZaehlerFort` → `advanceCounters`, `trefferquote` → `accuracyPercentage`, `entsperren` → `unlock`; Datei-/Ordnerstruktur englisch (`core/`, `domain/`, `infrastructure/`, `ui/texts.ts`, `keyboard-view.ts`, `scripts/generate-note-manifest.mjs`, `tests/core/`). (2) DD-8 revidiert: englische Identifikatoren; Deutsch nur noch als UI-Strings (`ui/texts.ts`, i18n-artig), als Domänen-Datenwerte (deutsche Notennamen, REQ-021-Dateinamen) und in der Prosa. (3) Alle Diagramme als GitHub-kompatible Mermaid-Blöcke: Abhängigkeitsdiagramm (flowchart, §3.2), Spiel-Zustandsmaschine (stateDiagram-v2, §4.5), Kern-Ereignisfluss (flowchart, §7.3), Vergleichs-Sequenz mit Ablöse-Abbruch (sequenceDiagram, §6.2), Tonumfang-Wechsel-Datenfluss (sequenceDiagram, §7.3 S4); ASCII-Diagramm §3.2 ersetzt. Keine fachlichen Verhaltensänderungen gegenüber v0.1; requirements.md v0.3 und architecture.md v0.4 unangetastet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 0.3     | 2026-10-31 | **Nutzeranforderung: Klassen implementieren Interfaces.** Alle vier Verträge aus `core/types.ts` werden durch Klassen implementiert (reine Struktur-Umstellung der zuvor funktionalen Factories, kein Verhaltensunterschied): `WebAudioEngine implements AudioEngine` (infrastructure/audio-engine.ts), `NoteCatalog implements NoteCatalog` (infrastructure/note-catalog.ts), `AppView implements AppView` (ui/app-view.ts) inkl. Teil-View-Klassen `KeyboardView`/`ControlsView`/`StatusView` mit schmalen gleichdateiigen Interfaces, `AppCore implements AppCore` (core/app-core.ts) mit Konstruktor-Injektion (`AppCoreDependencies`) und privatem State. Test-Fakes (`FakeAudioEngine`, `FakeAppView`) deklarieren `implements` explizit. Die Domäne (§4: `reduceGameState`, `validateRange`, `enumerateRange`, `advanceCounters`, Note-Helfer) bleibt bewusst rein funktional — Wertetypen/Reducer sind keine Instanz-Kandidaten (DD-Testbarkeit). §3.1/§3.3/§7.2 aktualisiert. Verifikation unverändert grün (tsc strict, 56/56 Vitest, 11/11 e2e, PWA-Build).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 0.4     | 2026-10-31 | **Nutzerentscheid 2026-10-31 — Tastenton-Priorität (REQ-042 überarbeitet, A-4/OF-5 überholt):** (1) Neues Maschinen-Ereignis `keyReleased` (§4.4): bei offener Runde `playNotes([targetNote])` (Zustand/Zähler unverändert), im `idle` keine Effekte; Übergangstabelle §4.5 und Diagramm ergänzt. (2) Alle Versuchs-Aufträge einstellig: `playNotes([attempt])` beim Drücken (auch beim korrekten Versuch — die Drei-Ton-Folge `[target, attempt, next]` entfällt), Zielton-Wiederholung beim Loslassen (§4.4/§4.5, §7 S3). (3) §6.2: Ablöse gilt auch für die Zielton-Wiederholung; Drücken/Loslassen-Sequenzdiagramm ersetzt den Korrekt-Versuch-Fall; Slot-Sequenz bleibt als Engine-Infrastruktur, liegt im Normalfluss brach (DD-5). (4) §7.2 Vertrag `AppCore.onKeyRelease`; §7.3/§3.2/§8 ergänzt (Release-Zeilen, Ablöse in beide Richtungen). (5) §9.3: Release-Erkennung über Window-`pointerup`/`pointercancel` + Set gehaltener Pointer-Ids, Wiederholung erst beim letzten Kontakt; `setPointerCapture`-Alternative verworfen. (6) §11: Zeilen 4/5 aktualisiert, neue Randfälle 6 (schnelles Loslassen vs. Dekodier-Puffer — akzeptiert) und 7 (Loslassen nicht verfügbarer Taste). (7) §13 Traceability REQ-042 aktualisiert; §14 Sync auf requirements v0.4/architecture v0.5 angehoben. Verifikation: tsc strict grün, 64/64 Vitest (8 neue `keyReleased`-/Release-Tests), e2e grün.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 0.5     | 2026-10-31 | **Nutzerwunsch 2026-10-31 — Abbrechen-Knopf (REQ-064) + Halten/Loslassen im freien Spiel (REQ-065); Basis requirements v0.5/architecture v0.6, Entscheidungen D1–D10:** (1) Maschinen-Effekt `{ kind: 'stopPlayback' }` neu (§4.4): `keyReleased` im `idle` erzeugt ihn (Ton verstummt beim Lösen des letzten Kontakts, kein zusätzlicher Ton — REQ-065 AC2, D10); offene Runde unverändert (`playNotes([targetNote])`, D9); Übergangstabelle/Diagramm §4.5 aktualisiert. (2) Vertrag `AppCore.onGameAbort()` (§7.2) + late-bound Handler `onGameAbort` (§3.2/§3.3, Kompositionsreihenfolge unverändert); Kern-Fluss **S6 — Spiel abbrechen** (§7.3): Guard (defensiver No-op im `idle` ohne `startPending`), `startPending = false` vor dem Dispatch, `gameEnded` (effektfrei, Feedback über Rückkehr ins freie Spiel gelöscht, Zähler unverändert, keine neue Runde, kein Dialog), danach **direkt** `engine.stopPlayback()` — bewusst kein Maschinen-Effekt und kein `unlock()`; Begründung in **DD-10** (Abbruch-Stopp = kein Wiedergabe-Auftrag, DD-5 deckt Aufträge ab; Präzedenzfall Tonumfang-Wechsel S4). (3) Abbrechen-Button `#game-abort` (§9.1/§9.4, D1/D2): dauerhaft gerendert neben dem Start-Button, Beschriftung „Spiel abbrechen“ (`ui/texts.ts`), `disabled` iff keine Runde offen **und** kein `startPending` — abgeleitet im `renderHeader` aus `game.phase + startPending` (DD-4), `disabled`-Attribut als zugänglicher Disabled-Zustand. (4) §7.3 S1 zu „Halten und Loslassen im freien Spiel“ erweitert (Drücken = `playNotes([note])` mit Ablöse, monophon D7; Lösen des letzten Kontakts → `stopPlayback`; Druck + sofortiges Lösen ohne nachstartenden Ton, D8); S3 Idle-Fall angeglichen. (5) §8: Lösen-im-freien-Spiel-Zeile auf Stopp umgestellt; drei Abbruch-Zeilen (offene Runde / `startPending` / No-op). (6) §11 Randfälle 12 (Abbrechen während Vorbereitung — danach startet nichts, D4/D6) und 13 (Abbrechen ohne laufendes Spiel — No-op). (7) §6.1/§6.2: `stopPlayback`-Verweis um Abbruch/freies Lösen ergänzt. (8) Teststrategie §12: Unit-Fälle für Abbruch- und Stopp-Regeln; E2E-Fahrten 8 (Abbrechen-Knopf) und 9 (freies Halten/Loslassen, Regression offene Runde); Test-Adapter exponiert zusätzlich `stopCount` auf `window.__earTrainingTestAdapter` (bestehende `playedOrders`-Konsumenten unangetastet). Engine bleibt unverändert; Traceability REQ-064/REQ-065 (§13), §14 Sync auf requirements v0.5/architecture v0.6 angehoben. **Review-Korrektur (Code-Review 2026-10-31):** §9.3 Loslassen-Beschreibung angeglichen — Lösen im freien Spiel stoppt den klingenden Tastenton (REQ-065 AC2/D10) statt „wirkungslos".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 0.6     | 2026-10-31 | **Nutzerwunsch 2026-10-31 — Halbtöne-Umschalter (REQ-066); Basis requirements v0.6/architecture v0.7, Entscheidungen E1–E8 (requirements.md §3.4):** (1) Domäne §4.1: `BLACK_NOTE_NAMES` + `isBlackKey` als **einziger Owner** der Schwarz-/Weiß-Klassifikation (A-3/AA-1) — genutzt vom zentralen Kern-Filter und von der Tastatur („weiß" = `!isBlackKey(note)`, view-lokales `WHITE_NOTE_NAMES` entfällt); §3.1/§3.2 aktualisiert. (2) SessionState §7.1 um `halftonesIncluded` erweitert (Owner Kern, Standard true, nicht persistiert REQ-056). (3) Vertrag §7.2: `AppCore.onHalftonesToggled()` (Flip-Muster wie `onLabelsToggled`; late-bound Handler §3.2/§3.3, Kompositionsreihenfolge unverändert); `MessageKey` unverändert — der AC5-Fall wiederverwendet `tooFewPlayableNotes`. (4) Kern-Fluss **S7 — Halbtöne-Einbezug umschalten** (§7.3, E2–E4): `unlock()` (Checkbox-Klick = Nutzergeste) → Flip → bei offener Runde `gameEnded` (Übergangsphase = freies Spiel, DD-6-Analogon) → **zentraler Filter** (Bereich ∩ verfügbar ∩ nicht-defekt ∩ Halbtöne-Einbezug) → `renderHeader` + `renderKeyboard` (Signatur umfasst die Umschaltung) → `stopPlayback()` (S4-Präzedenzfall: jeder tatsächliche Konfigurationswechsel stoppt) → bei offener Runde synchron `gameStarted` mit dem gefilterten Vorrat (A-11: Zähler-Reset im Übergang) bzw. bei < 2 spielbaren Tönen Start-Schutz-Meldung `tooFewPlayableNotes` ohne Zähler-Reset (E5); im freien Spiel nur Anpassung, kein Start; **keine erneute Vorbereitung** (Begründung: `prepareRange` enumeriert stets den vollen Bereich, der Puffer-Cache hält alle Töne — AA-7); laufende Vorbereitung: der Abschluss-Handler rechnet über denselben zentralen Filter neu und löst `startPending` mit dem gefilterten Vorrat auf; No-op unmöglich (Flip-Muster: programmatisches Re-Sync feuert kein `change`). Begründung in **DD-11** (synchroner Neustart ohne erneute Vorbereitung; verworfene Alternative: `startPending` + erneutes `beginPreparation` — unnötiger async-Hop plus Re-Präparation gecacheter Puffer). (5) Maschine ausdrücklich **unverändert** (DD-7): §4.4/§4.5 um den Hinweis ergänzt, dass die Umschaltung kein Maschinen-Ereignis ist (Kern komponiert `gameEnded` + `gameStarted` wie beim Tonumfang-Wechsel). (6) §8 um drei Umschalter-Zeilen ergänzt (offene Runde / freies Spiel / laufende Vorbereitung). (7) §9.1: Checkbox `#halftones-toggle` nach dem oberen Select (REQ-063-Muster, Standard angehakt, nicht persistiert REQ-056); §9.2: Deaktivierung als reine Render-Ableitung `button.disabled = isBlackKey(note) && !session.halftonesIncluded` (DD-4), Klasse `deactivated` (Dimmen) bewusst verschieden von `unavailable` (REQ-020 AC2 bleibt bedienbar mit Meldung), Präzedenz deaktiviert vor `unavailable`, Struktur-Signatur (`computeSignature`) um Umschalter-Bit erweitert (Randfall: alle Schwarztasten ladefehlerhaft); Delegations-Handler verwirft Kontakte auf deaktivierten Tasten vor der Verfolgung („keine Reaktion auf Zeigereingriff", AC3 — die native Sperre unterdrückt den im Container ankommenden `pointerdown` nicht). (8) §11: Fall 3 um Halbtöne-Abwahl ergänzt; neuer Fall 14 (Halbtöne abgewählt ⇒ < 2 spielbare Töne: Runde endet im freien Spiel, Start unterbleibt mit Meldung, Zähler bleiben; akzeptierter Randfall: `onNoteError` einer Schwarztaste bei Abwahl zeigt die bestehende Meldung — Ursache Dateifehler bleibt wahrheitsgetreu). (9) §12.1: Unit-Tests Kern (E1–E5), Maschinen-Regression weiß-only-Pool (DD-7), `isBlackKey`-Wahrheitstabelle; §12.2: E2E-Kurzfahrt 10 „Halbtöne-Umschalter (REQ-066)". (10) §13 REQ-066; §14 Sync auf requirements v0.6/architecture v0.7 angehoben. Maschine, Engine und Komponentengrenzen unverändert. **Deployment-Fix (2026-11-01):** MP3-URLs des Tondaten-Katalogs (und des Test-Adapters) auf `import.meta.env.BASE_URL` umgestellt — `filePath` war ein fester Root-Absolutpfad (`/assets/…`) und lud unter Sub-Verzeichnis-Deployments (`base: '/gehoerbildung/'`) alle Töne falsch (404 ⇒ REQ-020-Meldung, zuletzt „F4"); E2E-URLs (`APP_URL`, webServer-Prüfung) auf die Basis-Präfixe angeglichen; §4.3/DD-9 Formulierungen angepasst. **iOS-Fix (2026-11-01):** §6.4 — Engine hört auf Dokument-Ebene auf `pointerup`/`touchend`/`click` (WebKit-Aktivierungsereignisse; `pointerdown` wird von iOS nicht zuverlässig anerkannt) und ersetzt den vor der Geste erstellten Context deterministisch beim ersten `unlock()` synchron in der Geste (iOS-WebKit kann vor-Geste-Contexts nach Resume als `running` melden und stumm halten); Resume-Fehlschläge markieren den Kontext zusätzlich für die Ersetzung. Puffer-Cache bleibt nutzbar. **iOS-Callout-Fix (2026-11-01):** `-webkit-touch-callout: none` auf `#keyboard` (§9.2) unterdrückt den iOS-„Kopieren“-Dialog beim langen Antippen der Notennamen. |
| 0.7     | 2026-11-01 | **Nutzerwunsch 2026-11-01 — Statistik-Funktion (REQ-067–070); Basis requirements v0.7/architecture v0.8, Entscheidungen F1–F8 (requirements.md §3.5) und E10–E12/AA-8 (architecture.md):** (1) Neue Module (§3.1/§3.2): Statistik-Verlauf `domain/statistics/statistics.ts` (rein, §5.1: `StatisticsDay`, `localDateKey` lokale Zeitzone AA-8, `recordStatisticsEvent` als Projektion der REQ-050/051-Zählregeln, `sortDays` aufsteigend F3, Validierung), Statistik-Speicher `infrastructure/statistics-storage.ts` (§5.2: `LocalStatisticsStore` implementiert den `StatisticsStore`-Vertrag aus `core/types.ts` über localStorage — einziger localStorage-Kenner, E10; Schema `{ version: 1, days: { [dateKey]: { total, correct } } }` unter `gehoerbildung.statistik.v1`; Reparatur statt Migration, DD-12; Fehler als Resultat, kein Throw), Statistik-Ansicht `ui/statistics-view.ts` (§9.5: Balkendiagramm ohne Chart-Library E12, Rückkehr-/Löschen-Knopf, Leeransicht F7, Inline-Bestätigung DD-14). (2) `core/types.ts`: `StatisticsStore`/`StatisticsLoadResult`/`StatisticsSaveResult`, `SessionState.statisticsVisible` + `statisticsClearPending` + `statistics`, `AppView.renderStatistics`, `MessageKey.statisticsSaveFailed`, `AppCore.onStatisticsToggled/onStatisticsBack/onStatisticsClearRequested/onStatisticsClearConfirmed/onStatisticsClearCancelled`; `AppCoreDependencies` um `statisticsStore` + injizierbare `clock` erweitert (AA-8/DD-13). (3) Kern-Flüsse: S5 um Statistik-Laden ergänzt (Fehler ⇒ leer + Meldung); **S8** — Tagesstatistik schreiben unmittelbar nach jeder Zähler-Änderung (F6; freies Spiel schreibt nichts; `save`-Fehler ⇒ `statisticsSaveFailed` max. 1×/Sitzung, DD-15); **S9** — Statistik-Ansicht öffnen/schließen als reine `statisticsVisible`-Umschaltung ohne jeden Maschinen-/Zähler-Einfluss (Session-Invarianz, REQ-067 AC2); **S10** — Löschen mit Inline-Bestätigung (REQ-070: Abbrechen löscht nichts, Bestätigen ⇒ `clear` + Leeransicht, Session-Zähler unberührt). (4) §9.1 DOM-Gerüst: `#statistics-toggle`, `#statistics-view`-Bereich (Titel, `#statistics-back`, `#statistics-clear`, Inline-Bestätigung `#statistics-confirm`, Diagramm `#statistics-chart`, Leeransicht `#statistics-empty`). (5) Neue DD-12–DD-15 (Schema/Reparatur, lokale Tagesgrenze mit injizierbarer Uhr, Inline-Bestätigung statt `window.confirm`, Speicherfehler-Meldung max. 1×/Sitzung); §2 (Uhr/Statistik-Speicher als injizierte Abhängigkeiten). (6) §11 Randfälle 15–19 (Speicherfehler, beschädigter Bestand, Löschen-Abbruch, Mitternachts-Tagwechsel, Statistik-Ansicht bei offener Runde). (7) §12: statistics-Unit (FakeClock/FakeStatisticsStore), Statistik-Kern-Flüsse S8–S10, E2E-Fahrten 11–13 (Ansicht/Session-Invarianz, Balkenwerte + Reload-Persistenz, Löschen mit Bestätigung), localStorage-Reset im E2E-Setup. (8) §13 Traceability REQ-067–070, REQ-056/NFR-005 präzisiert; §14 Sync auf requirements v0.7/architecture v0.8 angehoben, OF-R3-1 aufgenommen. (9) Review-Runde 2026-11-01 (code-reviewer) eingearbeitet: `onStatisticsClearCancelled` in Vertrags-/Fluss-Listen ergänzt; Mitternachts-Semantik verbindlich auf **Starttag der Runde** festgelegt (`openRoundDateKey` — design §7.3 S8-Pseudocode, §11 Fall 18, architecture AA-8 synchronisiert); Meldungsbereich bleibt in der Statistik-Ansicht sichtbar (§9.5 — REQ-069 AC4); Boot-Guard für `window.localStorage` in main.ts dokumentiert (§5.2); beschädigtes JSON ⇒ ok/leer statt error (§5.2, §11 Fall 16 präzisiert); sichtbare Legende (§9.5); S9-Renderregel ohne `renderKeyboard` präzisiert; §12.2 E2E-Isolation korrekt beschrieben.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 0.8     | 2026-11-01 | **Nutzerentscheid 2026-11-01 — Wochenansicht, 30-Tage-Fenster, localStorage bestätigt (requirements.md §3.6 G1–G4; architecture v0.9 E13):** (1) Domäne §5.1 erweitert: `STATISTICS_WINDOW_DAYS`/`pruneToWindow` (G3 — Anzeige und Speicherbestand nutzen dasselbe 30-Tage-Fenster; Pruning beim Laden S5 und Schreiben S8), `isoWeek`/`weekKeyOfDateKey`/`StatisticsWeek`/`aggregateWeeks` (G2 — ISO-8601, Wochen-Jahr „YYYY-Www“, Montagstart; keine Wochen ohne Daten); die frühere unbegrenzte F3-Historie ist durch das Fenster ersetzt. (2) §7.3: S5 lädt + prunt, S8 schreibt den geprunten Bestand („recordStatisticsEvent + pruneToWindow + save“); Runden-Starttag-Zuordnung unverändert (§11 Fall 18). (3) §9.5: Wochenansicht — Gruppen je KW mit „KW 44“ + kompaktem Zeitraum (de-DE), aria-label „Kalenderwoche 44 (26.10.–1.11.2026): …“; Legende unverändert. (4) Neue **DD-16** (ISO-8601-Aggregation; verworfen: Kalender-Jahr-Spalten, Intl-Week-Option) und **DD-17** (Fenster mit Pruning beim Speichern; verworfen: nur Anzeige-Begrenzung, Pruning im Adapter/View). (5) §12: statistics-Unit um Fenster-/Wochen-Funktionen erweitert, Kern-S8-Tests um Pruning, E2E-Fahrt 12 auf Wochengruppen umgestellt. (6) §13 Traceability REQ-068/REQ-069 aktualisiert; §14 Sync auf requirements v0.8/architecture v0.9 (G1–G4, E13, OF-A-7 geschlossen).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 0.9     | 2026-11-28 | **Nutzerwunsch 2026-11-28 — Referenzton (REQ-071); Basis requirements v0.9/architecture v1.0, Entscheidungen H1–H5 (requirements.md §3.7):** (1) §4.4: `GameEvent` um den Ereigniswert `referenceNote` erweitert (`gameStarted`, `keyReleased` — DD-7-Muster; Maschine bleibt konfigurationsfrei), `targetOrder`-Hilfe: Zielton-Auftrag mit aktivem Referenzton zweistellig `[Referenzton, Zielton]` in EINEM Auftrag (DD-18 — verworfene Alternative: zwei getrennte Aufträge, weil die Ablöse den Zielton den Referenzton abschneiden ließe und DD-5 höchstens einen Auftrag je Übergang vorsieht); Tasten-Aufträge bleiben einstellig (H1). (2) §4.5: Tabelle + Mermaid um `[referenceNote?, targetNote]` ergänzt; Hinweis: Referenzton-Wechsel ist kein Maschinen-Ereignis. (3) §7.1: SessionState um `referenceNote` erweitert (Owner Kern, Standard `null` „Kein Referenzton“, nicht persistiert REQ-056). (4) §7.2: `AppCore.onReferenceSelected(note                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | null)`— kein`unlock()`(Select-Änderung ist keine Audio-Geste), identische Auswahl = No-op ohne Render, defensiver Ablehnungs-Guard für Optionen außerhalb des Vorrats (AC3). (5) Kern-Fluss **S11 — Referenzton wählen** (§7.3): reines Sitzungsfeld-Update +`renderHeader`; **`pruneReference(pool)`** an allen Vorrats-Neuberechnungen (S4 gegen den neuen Bereich, S7, `handleNoteError`, Vorbereitungsabschluss — H3/AC5, ohne Zusatz-Meldung, NFR-007); der Vorbereitungsabschluss rendert den Header grundsätzlich, damit die Select-Optionen nach dem ersten Abschluss freigeschaltet werden und der Rückfall sichtbar wird. (6) §8 um zwei Referenzton-Zeilen ergänzt (Wechsel während Wiedergabe/Runde — kein Stopp, wirkt auf den nächsten Zielton-Auftrag; Spielbarkeitsverlust — Rückfall). (7) §9.1: Select `#reference-select`nach den Tonumfang-Selects (Option „Kein Referenzton“ = Wert `` + Katalog-Töne; Optionen außerhalb des Vorrats deaktiviert, Muster REQ-066 AC3; Re-Sync je`renderHeader`, DD-4). (8) §11 um die Fälle 21 (Spielbarkeitsverlust des Referenztons; akzeptierter Randfall Referenzton = Zielton — derselbe Ton zweimal in einer Sequenz) und 22 (Auswahl vor abgeschlossenem Vorbereitungsabschluss) erweitert. (9) §12.1/§12.2: Unit-Bullets (REQ-071, H1–H5) und E2E-Kurzfahrt 14 „Referenzton“. (10) §13 REQ-071; §14 Sync auf requirements v0.9/architecture v1.0 angehoben. Maschinen-Zustände, Engine-Schnittstelle (nur Event-Typen), Komponentengrenzen und das Verhalten ohne Referenzton unverändert. |
| 1.0     | 2026-11-29 | **Nutzerwunsch 2026-11-29 — Klangquelle: Soundfont-Instrumente (REQ-072); Basis requirements v1.0/architecture v1.1:** (1) §6.1: `AudioEngine` um `setSoundSource(sourceId                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | null)`+`onSoundSourceError(handler)`erweitert; neues`NoteBufferLoader`-Interface (`loadBuffer(note, context)`) — Ton-Datenbeschaffung hinter der Engine, AudioContext je Aufruf (Engine behält die Kontext-Lebenslinie §6.4). (2) Neues **§6.5 „Tonquellen-Wechsel"**: Katalog-Loader (gebündelte MP3s, REQ-020/021) vs. Soundfont-Loader (`infrastructure/soundfont-loader.ts`, MusyngKite-CDN gleitz/midi-js-soundfonts, Basis-URL als Kompositionswurzel-Konfiguration); Parser (Marker-Schnitt + Schluss-Komma-Reparatur + JSON.parse **ohne Skript-Ausführung**, CSP-sicher), Tasten A0–C8 mit b-Vorzeichen über MIDI-Nummer adressiert (Ais4 → `Bb4`, A-3-Kreuz-Schreibweise abgebildet); Puffer-Cache/Fehlermarken quellenbezogen (`setSoundSource`leert beide — Rehabilitation AC3); Quell-Ausfall ⇒`SoundfontUnavailableError`, Engine-Latch einmal je Quelle ⇒ `soundfontUnavailable`(AC4), je-Ton-Meldungen unterdrückt bei erhaltenen Ausschlüssen; Fail-fast: gecachter Skript-Fehlversuch. (3) **DD-19** (§10): Tonquellen-Swap statt Engine-Neubau (verworfene Alternativen: zweiter Engine-Typ bricht die einmalige`onNoteError`-Registrierung des Kerns; Data-URI-`filePath`verletzt die REQ-021-Rolle des Katalogs). (4) §7.1: SessionState um`soundSourceId`erweitert (Owner Kern, Standard`null`, nicht persistiert REQ-056). (5) §7.2: `MessageKey`um`soundfontUnavailable`erweitert;`AppCore.onSoundSourceSelected(sourceId                                                                                                        | null)`; ``-Normalisierung, identische Auswahl = No-op. (6) Kern-Fluss **S12 — Klangquelle wählen** (§7.3): Muster S4 ohne Validierung — `gameEnded`bei offener Runde,`startPending`erhalten/gesetzt, Latch-Reset +`unavailableNoteKeys.clear()`(AC3),`renderHeader`, `stopPlayback`(S4/DD-10-Präzedenzfall),`engine.setSoundSource`, `beginPreparation`— Abschluss berechnet den Vorrat über denselben Filter und löst`startPending`auf (A-11-Muster); kein`unlock()`(Select-Änderung ist keine Audio-Geste, H2-Muster). (7) §9.1: Klang-Select`#sound-source-select`nach dem Referenzton-Select (Option „Eigene Töne" = Wert `` + kuratierte Instrumente mit deutschen Bezeichnungen; Re-Sync je`renderHeader`, REQ-063-Muster). (8) §11: Fälle 23 (Quelle nicht ladbar — einmal-Meldung, Unterdrückung der je-Ton-Meldungen, Ausschlüsse erhalten) und 24 (Wechsel während Runde/Wiedergabe/Vorbereitung — S4-Verhalten) ergänzt. (9) §12.1: Unit-Bullets (REQ-072 S12, Parser/Loader DD-19); §12.2: Kurzfahrt 14 dokumentiert bewusst keine CDN-Fahrt (flaky) — manuelle Verifikation §12.3. (10) §13 REQ-072 + NFR-005-Ausnahme; §14 Sync auf requirements v1.0/architecture v1.1 angehoben. Wiedergabeverhalten (Sequenz/Ablöse/Slots), Maschine, Zählregeln und das Verhalten mit „Eigene Töne" unverändert. |
