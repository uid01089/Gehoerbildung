# Architektur — Gehörbildungs-App

|             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Version** | 0.7                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Datum**   | 2026-10-31                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Status**  | Freigegeben (Nutzerbestätigung aller Architektur-Entscheidungen, 2026-10-31); v0.6 gleicht §5 Flüsse S1/S3/S6, §6, §3, AA und §14 an den **Nutzerwunsch 2026-10-31** (Abbrechen-Knopf REQ-064, Halten/Loslassen im freien Spiel REQ-065 — Entscheidungen D1–D10, requirements.md §3.3) an; v0.7 gleicht §5 Fluss S7, §6, §3, §9, AA und §14 an den **Nutzerwunsch 2026-10-31** (Halbtöne-Umschalter REQ-066, Entscheidungen E1–E8, requirements.md §3.4) an                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Basis**   | `doc/requirements.md` v0.6. Die dortigen Annahmen A-2, A-10, A-11 werden als Arbeitsannahmen übernommen; A-4 ist durch den Nutzerentscheid 2026-10-31 überholt (REQ-042: Tastenton-Priorität beim Drücken, Zielton beim Loslassen); die Entscheidungen D1–D10 (§3.3: Abbrechen-Knopf REQ-064, Halten/Loslassen im freien Spiel REQ-065, Monophonie ohne Polyphonie) werden als Arbeitsentscheidungen übernommen; die Entscheidungen E1–E8 (requirements.md §3.4: Halbtöne-Umschalter REQ-066 — Checkbox, zentrale Pool-Filterung, dargestellt-aber-deaktiviert, Konfigurationswechsel-Semantik wie REQ-032/A-11) werden als Arbeitsentscheidungen übernommen; A-3 (Notennamen, Vorzeichen-Konvention) und A-12 (Standard-Tonumfang F3–F4) sind in v0.3 geklärt/bestätigt (OF-R2-2 gelöst); OF-R2-1 (MP3-Benennung anhand realer Dateien) bleibt Arbeitsannahme. |

---

## 1. Systemkontext

Die Anwendung ist ein **rein client-seitiges System**: eine statische Web-App
ohne Serverlogik zur Laufzeit (NFR-005, OF-2, OF-3). Es gibt genau eine
Laufzeitkomponente — die App im Browser bzw. als installierte PWA — sowie eine
reine Auslieferungsinfrastruktur (statischer Host), die nur beim Laden im Bild
erscheint und danach keine Rolle mehr spielt (NFR-005).

```
┌──────────┐  Bedienung: Maus / Touch   ┌─────────────────────────────────────┐
│  Nutzer  │◀──────────────────────────▶│  Browser bzw. installierte PWA      │
└──────────┘                            │  ┌───────────────────────────────┐  │
                                        │  │ App: UI · Spiel · Audio ·     │  │
                                        │  │ Tonumfang · Zähler            │  │
                                        │  └───────────────────────────────┘  │
                                        │   ▲ assets: MP3-Tondaten + Manifest │
                                        └───┼─────────────────────────────────┘
                                            │ nur beim Laden (danach autark, NFR-005)
                                   ┌────────┴─────────┐
                                   │ statischer Host  │  (nur Auslieferung,
                                   └──────────────────┘   HTTPS wegen PWA/SW)
```

**Grenzen des Systems** (aus §2 Scope des Requirements-Dokuments): kein
Server-Backend, keine Nutzerkonten, keine Persistierung irgendeines Zustands
(REQ-056), kein Upload von Tondaten zur Laufzeit (OF-2), keine Tonsynthese und
keine MIDI-Anbindung. Die MP3-Aufnahmen sind Teil des Quellcodes
(`assets`-Verzeichnis) und werden im Build gebündelt (REQ-020, OF-2).

---

## 2. Technologieentscheidung

| Baustein      | Entscheidung                                                                                                                                                                                    | Begründung (bezogen auf Anforderungen)                                                                                                                                                                                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI            | **Vanilla TypeScript, kein UI-Framework**                                                                                                                                                       | Eine einzige Ansicht, wenige Widgets (Tastatur, Zähler, Steuerleiste mit Tonumfang-Einstellung, Start/Abbruch, Halbtöne-Umschalter, Beschriftungs-Toggle). Eine explizite Zustandsmaschine (§6) macht ein Framework-Rendering-Modell überflüssig; geringeres Bundle, weniger Abhängigkeiten, direkte Kontrolle über Touch-/Pointer-Verhalten (REQ-013, NFR-004). |
| Sprache       | **TypeScript** (strikter Modus)                                                                                                                                                                 | Typsicherheit für die Zustandsmaschine (disjunkte Zustandstypen) und die Ton-Domäne (Notenname + Oktave); reduziert Fehlerklassen bei den Zählregeln (REQ-043/050/051).                                                                                                                                                                                          |
| Build/Tooling | **Vite** (Dev-Server, Bundling, Asset-Handling)                                                                                                                                                 | MP3-Dateien werden als Build-Assets eingebunden (REQ-020, OF-2, NFR-006), Minifizierung, PWA-Integration per etabliertem Plugin. Alternativ „kein Build" wäre für MP3-Bundling + Manifest + PWA manuell nachzubauen — mehr Aufwand ohne Vorteil.                                                                                                                 |
| PWA           | **Web-App-Manifest + Service Worker** (erzeugt durch `vite-plugin-pwa`)                                                                                                                         | Installierbarkeit (REQ-002, Soll) setzt in Chromium-Browsern einen Service Worker voraus; Safari nutzt das Manifest. Ein minimaler Precache-Service Worker liefert die Offline-Fähigkeit (NFR-003, Kann) nahezu ohne Mehraufwand mit.                                                                                                                            |
| Tests         | **Vitest** (Unit, DOM-freie Logik) + **Playwright** (Browser-E2E)                                                                                                                               | Spiellogik, Tonumfang-Validierung und Zähler werden bewusst DOM- und Audio-frei gehalten (§10), sodass die Kernregeln ohne Browser testbar sind.                                                                                                                                                                                                                 |
| Laufzeit-APIs | **Web Audio API** für Wiedergabe, Pointer Events für Eingabe, standardisierte Browser-APIs — bewusst **ohne** fertige Audio- oder Tastatur-Library (Evaluation: §12 E9; Rückfalloption: OF-A-6) | Der Wiedergabebedarf ist schmal (Dekodieren, Ablöse, Tonfolge, Unlock) und wird durch direkte API-Nutzung mit kontrollierter Vor-Dekodierung am besten erfüllt (NFR-002, REQ-022); Abstraktionsschichten bringen hier keinen nachweisbaren Nutzen.                                                                                                               |

**Zielplattformen:** aktuelle Versionen von Chrome, Edge, Firefox, Safari
(Desktop) sowie Chrome (Android) und Safari (iOS/iPadOS) (NFR-001, A-7).
Verwendete APIs (Web Audio, Pointer Events, Service Worker, Web-App-Manifest)
sind in allen Zielbrowsern verfügbar; fallspezifische Abweichungen (z. B.
Install-Prompt nur in Chromium) behandelt die Infrastrukturschicht bzw. die
UI (kein Featuresnippen, feature detection an genau einer Stelle).

**Deployment-Constraint:** Service Worker und Installierbarkeit setzen HTTPS
bzw. `localhost` voraus; der statische Host muss das daher anbieten.

---

## 3. Komponenten und Verantwortlichkeiten

Sieben Komponenten mit jeweils einer klaren Verantwortlichkeit; Schnittstellen
sind als konzeptionelle Operationen beschrieben (keine Signaturen — das ist
Gegenstand von `doc/design.md`).

| Komponente                         | Verantwortlichkeit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Bietet an (konzeptionelle Schnittstelle)                                                                                                                                                                                               | Benötigt                                                            |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **UI / Präsentation**              | Rendern der Klaviertastatur (REQ-010, REQ-012), Steuerleiste (Tonumfang-Einstellung REQ-030, Spielstart REQ-047, Spiel-Abbruch REQ-064 — dauerhaft gerendert, im freien Spiel ohne ausstehenden Start deaktiviert, bei offener Runde oder ausstehendem Start (`startPending`) aktiviert, D1/D2/D4/D6, Beschriftungs-Toggle REQ-063), Halbtöne-Umschalter (REQ-066, E1: Checkbox nach dem REQ-063-Muster, Standard eingeschaltet), Zähler-/Quote-Anzeige (REQ-052/053), visuelles Feedback (REQ-043 AC3), Fehlermeldungen (NFR-007). Kein eigener Fachzustand.                       | Ereignisse melden (Tastendruck, Taste lösen, Tonumfang geändert, Spiel starten, Spiel abbrechen, Halbtöne-Einbezug umschalten, Beschriftung umschalten); Zustand fürs Rendern empfangen (Tastenliste, Spielstatus, Zähler, Meldungen). | App-Kern                                                            |
| **App-Kern / Orchestrierung**      | Verdrahtung aller Komponenten; setzt UI-Ereignisse in Befehle an Domain/Infrastruktur um — inkl. Spiel-Abbruch (REQ-064: Maschinen-Ereignis `gameEnded`, Wiedergabe-Stopp, Verwerfen eines ausstehenden Starts `startPending`) und Halbtöne-Einbezug (REQ-066: zentrale Filterung der spielbaren Töne um die abgewählten Schwarztasten; Konfigurationswechsel-Semantik wie REQ-032/A-11 — laufendes Spiel endet, neues Spiel mit dem gefilterten Vorrat beginnt automatisch); führt die von der Spiellogik gelieferten Effekte aus; Session-Lifecycle (Standard-Tonumfang REQ-035). | — (interner Vermittler; einzige Stelle, die alle Komponenten kennt)                                                                                                                                                                    | alle                                                                |
| **Spiel-Logik (Zustandsmaschine)** | Regelwerk des Übungsmodus: Runden, Versuche, Bewertung nach Erstversuch-Regel (REQ-040–045, REQ-047), Abbruch ins freie Spiel ohne Zähler-Reset (REQ-064, D3), Zielton-Zufall (≠ vorheriger Zielton, REQ-044 AC2); entscheidet im freien Spiel über Halten/Loslassen (REQ-065, D10). Rein und DOM-/Audio-frei. Der Halbtöne-Filter liegt bewusst im App-Kern; die Maschine erhält den Vorrat weiter als Ereigniswert (DD-7).                                                                                                                                                        | Ereignisse annehmen (Spiel starten, Versuch mit Ton, Taste lösen, Spiel abbrechen, Tonumfang-Wechsel); resultierenden Zustand + Liste von Effekten liefern (Wiedergabe-Aufträge, Zähler-Updates, Feedback).                            | Tonumfang-Modell (Töne des Bereichs), Zähler (als Effekt-Empfänger) |
| **Tonumfang-Modell**               | Fachliche Repräsentation von Tönen (deutscher Notenname + Oktave, A-3), Sortierreihenfolge, Aufzählung eines Bereichs, Validierung (REQ-030/031: Untergrenze < Obergrenze, Mindestumfang 2 Töne), Standard F3–F4 (REQ-035). Rein.                                                                                                                                                                                                                                                                                                                                                   | Verfügbare Töne erfragen; Bereich validieren und aufzählen.                                                                                                                                                                            | Tondaten-Katalog (welche Töne existieren)                           |
| **Zähler / Statistik**             | Sitzungsbezogene Zähler „insgesamt" und „richtig erkannt" (REQ-050/051) abzüglich keiner Persistierung (REQ-056); abgeleitete Trefferquote mit Neutral-Element bei 0 Runden (REQ-053, Kann). Rein.                                                                                                                                                                                                                                                                                                                                                                                  | Zählerstand erfragen; Zähler-Ereignisse annehmen (Runde gestartet, Runde richtig erkannt); zurücksetzen.                                                                                                                               | —                                                                   |
| **Tondaten-Katalog**               | Build-Zeit-Verzeichnis der verfügbaren MP3s (Manifest), Zuordnung Ton → Dateipfad nach Konvention `<Notenname><Oktave>.mp3` (REQ-021, A-2, NFR-006); Meldung bei fehlendem/nicht ladbarem Ton (REQ-020 AC2).                                                                                                                                                                                                                                                                                                                                                                        | Verfügbare Töne und Dateipfade erfragen; Lade-/Dekodierfehler je Ton melden.                                                                                                                                                           | Audio-Engine (lädt die Dateien)                                     |
| **Audio-Engine**                   | Wiedergabe der dekodierten Aufnahmen: Vorhalt/Dekodierung (Preloading), Ablöseverhalten ohne Überlagerung (REQ-022), geordnete Tonfolgen als Slot-Sequenz (Engine-Infrastruktur — im normalen Spielflow einstellig seit Nutzerentscheid 2026-10-31, REQ-042/design.md §6.2), Audio-Context-Unlock nach erster Nutzerinteraktion.                                                                                                                                                                                                                                                    | Bereich vorbereiten (vordekodieren); Einzelton abspielen; Tonfolge abspielen; laufende Wiedergabe abbrechen.                                                                                                                           | Tondaten-Katalog (Pfade, Verfügbarkeit), Browser-Audio              |

Die Spiel-Logik ist **rein**: Sie erzeugt auf Ereignisse hin eine Liste von
Effekten („spiele Tonfolge X", „erhöhe Zähler Y", „zeige Feedback Z"), die der
App-Kern ausführt. Dadurch enthält sie keinerlei Bezug zu DOM, Audio oder
Timern und ist vollständig deterministisch testbar (injectierbarer Zufall).

Mit v0.6 (Abbrechen-Knopf REQ-064, Halten/Loslassen im freien Spiel REQ-065)
entstehen **keine neuen Komponenten und keine neuen Bibliotheken**: Der Abbruch
ist ein zusätzliches UI-Ereignis, das der App-Kern über die bestehenden
Verträge abwickelt (Maschinen-Ereignis `gameEnded`, Engine-Stopp der laufenden
Wiedergabe), und das Lösen im freien Spiel nutzt dieselbe Ablöse-/Stopp-
Mechanik der Engine. Die Audio-Engine bleibt funktional unverändert; die
Wiedergabe-Entscheidungen bleiben im Maschinen-/Core-Muster (D10,
`doc/design.md`).

---

## 4. Schichtung und Abhängigkeiten

Abhängigkeiten zeigen ausschließlich nach unten; keine zirkulären Abhängigkeiten.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Präsentation (UI/View): Tastatur, Steuerleiste, Zähler, Feedback      │
└───────────────▲───────────────────────────────────────▲──────────────┘
      Ereignisse (Tastendruck, Einstellungen, Spielstart)│
      Zustands-/Effekt-Updates                           │
┌───────────────┴───────────────────────────────────────┴──────────────┐
│                     App-Kern / Orchestrierung                         │
└───────▲─────────────────────▲──────────────────────▲─────────────────┘
        │                     │                      │
┌───────┴─────────┐   ┌───────┴────────┐   ┌─────────┴────────┐
│ Spiel-Logik     │   │ Tonumfang-Mod. │   │ Zähler/Statistik │   ← Domain (rein)
│ (Zustandsm.)    │   │ + Validierung  │   │                  │
└─────────────────┘   └────────────────┘   └──────────────────┘
┌──────────────────────────────────────────────────────────────────────┐
│ Infrastruktur: Audio-Engine (Web Audio) · Tondaten-Katalog (Manifest) │
└──────────────────────────────────────────────────────────────────────┘
```

- Die Domain (Spiel-Logik, Tonumfang-Modell, Zähler) kennt weder UI noch
  Audio; sie arbeitet nur mit Werten und Effektbeschreibungen.
- Die UI kommuniziert **nur** mit dem App-Kern, nie direkt mit Audio oder
  Domain — das hält den Präsentationscode austauschbar und die Regeln testbar.
- Der Tondaten-Katalog ist die einzige Stelle, die die Dateinamen-Konvention
  (REQ-021) kennt; die Spiel-Logik kennt nur „Töne".

---

## 5. Datenfluss (Szenarien)

Alle Szenarien folgen demselben Muster: **UI-Ereignis → App-Kern →
Spiel-Logik (Wiedergabe- und Spielentscheidungen, D10) → Effekte →
Audio/Zähler/UI.**

**S1 — Halten und Loslassen im freien Spiel** (REQ-011, REQ-022, REQ-065;
Nutzerwunsch 2026-10-31):
Tastendruck (View) → App-Kern → Maschinen-Ereignis `attempt` im freien Spiel
(Zustand `Inaktiv`): Effekt „spiele Ton" → App-Kern → Audio-Engine; der Ton
klingt, solange die Taste gehalten wird (REQ-065 AC1).
Eine neue Wiedergabe löst die laufende ab (abgebrochen und neu gestartet, nie
überlagert) — bei mehreren gehaltenen Tasten klingt der **zuletzt gedrückte**
Ton (monophon, D7, AA-6). **Lösen** (View) → App-Kern → Maschinen-Ereignis
`keyReleased` im freien Spiel: das Lösen des **letzten** gehaltenen Kontakts
stoppt die laufende Wiedergabe, der Ton verstummt sofort — es ertönt kein
zusätzlicher Ton (REQ-065 AC2, D8/D10). Ein Druck, dem unmittelbar ein Lösen
folgt, erzeugt keinen nachstartenden Ton — der Stop überholt noch wartende
(u. U. erst dekodierende) Wiedergabe-Aufträge des Drucks (REQ-065 AC3, D8).
Zähler bleiben unverändert (REQ-047 AC1).

**S2 — Spiel starten** (REQ-047, REQ-040):
Button → App-Kern → Spiel-Logik: Zustandsmaschine von „Inaktiv" in die erste
Runde; Effekte: Zähler zurücksetzen (A-11), Zielton ziehen, „insgesamt" +1
(REQ-050 AC1), Zielton abspielen, Spielstatus an die UI.

**S3 — Versuch während offener Runde** (REQ-041/042/043, A-10; Nutzerentscheid
2026-10-31):
Tastendruck → App-Kern → Spiel-Logik bewertet (Erstversuch-Regel) und liefert
Effekte: der **Tastenton allein** wird sofort abgespielt — die laufende
Wiedergabe wird abgelöst (abgebrochen und neu gestartet, nie überlagert;
REQ-042 AC1), Feedback „getroffen/verfehlt" rein visuell an die UI (REQ-043
AC3, OF-4), Zähler-Update nur bei Rundenwechsel (REQ-050/051). Beim
**Loslassen** des letzten gehaltenen Kontakts spielt die App den aktuellen
Zielton erneut (`keyReleased` → `[Zielton]`, REQ-042 AC2); nach korrektem
Versuch den **neuen** Zielton der Folgerunde (REQ-044). Im freien Spiel
wiederholt das Loslassen keinen Zielton (kein Referenzton, REQ-042 AC4) — dort
stoppt es den klingenden Tastenton (REQ-065, siehe S1; D9 hält das
Rundenverhalten unverändert). Die Engine-Serialisierung (genau eine
aktive Wiedergabe, Ablöse in beide Richtungen) bleibt: es sind nie zwei Töne
gleichzeitig hörbar (REQ-022 AC3).

**S4 — Tonumfang-Wechsel** (REQ-030/031/032, A-11):
Einstellungsänderung → App-Kern → Tonumfang-Modell validiert. Ungültig:
Meldung (NFR-007), alte Einstellung bleibt wirksam (REQ-031 AC3). Gültig:
Effekte — Tastatur neu aufbauen (REQ-012), Audio-Engine bereitet den neuen
Bereich vor; lief das Spiel, beginnt ein **neues Spiel** (Zustand + Zähler
zurück, erste Runde, REQ-032 AC2); war kein Spiel aktiv, bleibt die App im
freien Spiel.

**S5 — Sitzungsstart** (REQ-035, REQ-056):
App-Laden → App-Kern initialisiert Tonumfang F3–F4 (Standard, A-12), Zähler
0/0, Spielzustand „Inaktiv"; Manifest/Audio-Engine bereiten den Standardbereich
vor. Alles sitzungsbasiert — kein Storage (REQ-056).

**S6 — Spiel abbrechen** (REQ-064; Nutzerwunsch 2026-10-31, D1–D6):
Abbrechen-Button (dauerhaft gerendert, bei offener Runde oder ausstehendem
Start `startPending` aktiviert, sonst deaktiviert, D1/D2/D4/D6)
→ App-Kern (`onGameAbort`) → Maschinen-Ereignis `gameEnded` → Zustandsmaschine
zurück in `Inaktiv` (freies Spiel). Effekte/Seiteneffekte: die laufende
Wiedergabe stoppt sofort (D5); ein ausstehender Start (`startPending`) wird
verworfen — danach startet keine verzögerte Runde mehr (D4/D6); das Runden-/
Versuchs-Feedback wird gelöscht (AC6). Bewusst **kein** Spiel(neu)start
(AA-5): Zähler bleiben unverändert — „insgesamt" behält die abgebrochene
Runde, „richtig erkannt" wie bewertet (D3, AC5); es beginnt keine automatische
neue Runde (AC3) und es erscheint kein Bestätigungsdialog (AC7). Danach gilt
das freie Spiel gemäß S1.

**S7 — Halbtöne-Einbezug umschalten** (REQ-066, E2–E4):
Checkbox (Standard eingeschaltet) → App-Kern → Sitzungszustand umschalten; lief eine Runde →
Maschinen-Ereignis `gameEnded` (Übergangsphase = freies Spiel) → `playableNotes` neu über den
**zentralen Filter** (Bereich ∩ verfügbar ∩ Halbtöne-Einbezug) → Tastatur sofort neu aufbauen
(schwarze Tasten dargestellt, aber deaktiviert) → laufende Wiedergabe stoppen (Präzedenzfall S4:
jeder tatsächliche Konfigurationswechsel ruft den Stopp auf) → **automatisches neues Spiel** mit
dem gefilterten Vorrat (Zähler-Zurücksetzen gebunden an den `gameStarted`-Übergang; bei < 2
spielbaren Tönen stattdessen Start-Schutz-Meldung, E5); war kein Spiel aktiv → nur Anpassung,
kein Start. Während einer laufenden Bereichsvorbereitung: nur Zustandsupdate — der
Vorbereitungsabschluss rechnet `playableNotes` über denselben zentralen Filter neu und löst einen
ausstehenden Start (`startPending`) mit dem gefilterten Vorrat auf.
**Keine erneute Bereichsvorbereitung nötig** (siehe AA-7).

---

## 6. Spiel-Zustandsmodell

Die Spiel-Logik ist eine **explizite Zustandsmaschine** mit drei diskreten
Zuständen. Die Erstversuch-Regel (A-10: der erste Tastendruck einer Runde
entscheidet über „richtig erkannt") ist im Zustand selbst verankert, nicht in
einem booleschen Flag: „Erstversuch ausstehend" und „mind. ein Fehlversuch"
sind verschiedene Zustände.

**Zustände:**

| Zustand                          | Bedeutung                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `Inaktiv`                        | Freies Spiel; kein Übungsmodus aktiv (REQ-047 AC1).                                                         |
| `Runde — Erstversuch ausstehend` | Zielton vorgegeben, noch kein Tastendruck in dieser Runde. Erster Druck entscheidet über „richtig erkannt". |
| `Runde — Retry`                  | Zielton vorgegeben, mindestens ein Fehlversuch; Runde bleibt offen (REQ-045), Zielton unverändert.          |

Zustandsattribute: nur der Zielton (im Runde-Zustand). Geteilter globaler State
existiert sonst nicht — Tastatur und Zähler sind reine Projektionen.

**Übergänge und Nebeneffekte:**

| Von                     | Ereignis                                       | Nach                                        | Effekte (ausgeführt vom App-Kern)                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Inaktiv`               | „Spiel starten" (REQ-047)                      | `Runde — Erstversuch`                       | Zähler 0/0; Zielton ziehen; „insgesamt" +1; Zielton abspielen; Status an UI                                                                                                                                           |
| `Runde — Erstversuch`   | Versuch = Zielton (REQ-043 AC1)                | `Runde — Erstversuch` (neue Runde, REQ-044) | „richtig erkannt" +1; Tastenton abspielen (einstellig, REQ-042); Feedback „getroffen"; neuer Zielton (≠ alt) ziehen; „insgesamt" +1                                                                                   |
| `Runde — Erstversuch`   | Versuch ≠ Zielton (REQ-045)                    | `Runde — Retry`                             | Tastenton abspielen (einstellig, REQ-042); Feedback „verfehlt"                                                                                                                                                        |
| `Runde — Retry`         | Versuch = Zielton                              | `Runde — Erstversuch` (neue Runde, REQ-044) | Tastenton abspielen; Feedback „getroffen" — **zählt nicht** als „richtig erkannt" (A-10, REQ-043 AC2); neuer Zielton (≠ alt); „insgesamt" +1                                                                          |
| `Runde — Retry`         | Versuch ≠ Zielton                              | `Runde — Retry`                             | Tastenton abspielen; Feedback „verfehlt"; Zähler unverändert (REQ-050 AC1)                                                                                                                                            |
| `Runde — *`             | Loslassen des letzten Kontakts (REQ-042)       | unverändert                                 | Zielton erneut abspielen — nach korrektem Versuch der neue Zielton; kein Zustands-/Zähler-Effekt (REQ-042 AC2/AC3)                                                                                                    |
| `Inaktiv`               | Loslassen des letzten Kontakts (REQ-065, v0.5) | `Inaktiv`                                   | laufende Wiedergabe stoppen — der Ton verstummt sofort; kein zusätzlicher Ton, freies Spiel hat keinen Referenzton (REQ-042 AC4, D8/D10)                                                                              |
| `Runde — *`             | „Spiel abbrechen" (REQ-064, D1/D2)             | `Inaktiv`                                   | laufende Wiedergabe sofort stoppen (D5); ausstehenden Start (`startPending`) verwerfen (D4/D6); Feedback löschen (AC6); Zähler unverändert — keine automatische neue Runde, kein Bestätigungsdialog (AC3/AC5/AC7, D3) |
| `Inaktiv`               | gültiger Tonumfang-Wechsel (kein Spiel aktiv)  | `Inaktiv`                                   | Tastatur neu aufbauen; Bereich vorbereiten                                                                                                                                                                            |
| `Runde — *`             | gültiger Tonumfang-Wechsel (REQ-032 AC2, A-11) | `Runde — Erstversuch` (neues Spiel)         | wie „Spiel starten": Zustand + Zähler zurück; Tastatur neu; Bereich vorbereiten                                                                                                                                       |
| `Runde — *`             | „Halbtöne umgeschaltet" (REQ-066, E4)          | `Runde — Erstversuch` (neues Spiel)         | wie „Spiel starten": Zustand + Zähler zurück (Vorrat ohne Schwarztasten); Tastatur neu; laufende Wiedergabe stoppen — bei < 2 spielbaren Tönen: `Inaktiv` + Start-Schutz-Meldung                                      |
| `Inaktiv`               | „Halbtöne umgeschaltet" (kein Spiel aktiv)     | `Inaktiv`                                   | Tastatur neu aufbauen; Vorrat anpassen; laufende Wiedergabe stoppen; kein Start                                                                                                                                       |
| `Inaktiv` / `Runde — *` | ungültiger Tonumfang (REQ-031)                 | unverändert                                 | verständliche Meldung (NFR-007); letzte gültige Einstellung bleibt aktiv                                                                                                                                              |

Hinweise:

- Seit dem **Nutzerentscheid 2026-10-31** gibt es keine Vergleichs-Sequenz
  mehr: der Tastenton ertont beim Drücken allein und sofort (REQ-042 AC1), der
  Zielton beim Loslassen erneut (AC2) — nach korrektem Versuch bereits der
  neue. Die frühere Ton–Ton–neuer-Ton-Folge ist entfallen; die Slot-Planung
  bleibt als Engine-Infrastruktur erhalten (design.md §6.2, DD-5).
- Ein neuer Zielton wird per Zufall gezogen und unterscheidet sich garantiert
  vom vorherigen (REQ-044 AC2); bei Bereichsgröße 2 ist der Folgeton damit
  deterministisch der andere Ton (konsistent mit REQ-031 AC2).
- Jeder Tastendruck während einer offenen Runde ist ein Versuch (REQ-041 AC1)
  und unterbricht die laufende Wiedergabe — der Tastenton spielt allein
  (REQ-042 AC1; siehe AA-2). Das Loslassen des letzten Kontakts wiederholt den
  Zielton (Ablöse gilt in beide Richtungen).
- Im freien Spiel klingt der Ton beim Halten und verstummt beim Lösen des
  letzten Kontakts (REQ-065; siehe S1 und AA-6) — dieselbe Ablöse-/Stopp-
  Mechanik wie in der Runde, Monophonie bleibt (D7–D10).
- Der Abbrechen-Button (REQ-064) beendet das laufende Spiel zurück in
  `Inaktiv`, ohne Zähler-Reset und ohne automatische neue Runde; Feedback wird
  gelöscht, ein ausstehender Start verworfen (D3–D6; siehe S6 und AA-5).
- Der Halbtöne-Umschalter ist **kein** eigenes Maschinen-Ereignis — der Kern
  komponiert `gameEnded` + `gameStarted` wie beim Tonumfang-Wechsel
  (DD-6-Analogon); die Maschine bleibt frei von Konfigurationswissen (DD-7).

---

## 7. Audio-Architektur

Ziel ist NFR-002 (Wiedergabebeginn ≤ 200 ms nach Tastendruck, Soll) bei
gleichzeitig sauberem Ablöseverhalten (REQ-022).

**Grundprinzip: Vor-Dekodierung statt Laden beim Tastendruck.** Die Audio-Engine
nutzt die Web Audio API: MP3-Dateien werden beim Sitzungsstart bzw. beim
Tonumfang-Wechsel für alle Töne des **aktuellen Bereichs** dekodiert und als
AudioBuffer im Speicher gehalten (Beispiel F3–F4 = 13 Töne: F, Fis, G, Gis, A,
Ais, H, C, Cis, D, Dis, E, F). Ein Tastendruck triggert dann nur noch das
Abspielen eines bereits dekodierten Puffers — die Latenz liegt typischerweise
deutlich unter 50 ms und damit sicher innerhalb von NFR-002. `prepareRange`
dekodiert stets den **vollen** Bereich inkl. Schwarztasten; die Abwahl des
Halbtöne-Einbezugs (REQ-066) wirkt nur auf Kern-Filter und
Tastatur-Darstellung — dekodierte Puffer der Schwarztasten bleiben im Cache
und sind beim Wieder-Einschalten sofort verfügbar (keine erneute
Vorbereitung).

- **Wiedergabe:** genau eine aktive Quelle; eine neue Wiedergabe bricht die
  laufende ab (REQ-022 AC1/AC2) — beim Drücken wie beim Loslassen des letzten
  Kontakts (REQ-042), beim Lösen im freien Spiel (REQ-065) und beim Spiel-
  Abbruch (REQ-064, D5). Ein Stop überholt dabei noch wartende (u. U. erst
  dekodierende) Wiedergabe-Aufträge des Drucks (D8) — ein Druck mit
  unmittelbarem Lösen erzeugt keinen nachstartenden Ton. Geordnete Tonfolgen
  (Engine-Infrastruktur; im normalen
  Spielflow einstellig seit Nutzerentscheid 2026-10-31, REQ-042) werden intern
  mit einer festen kurzen Pause zwischen den Tönen abgespielt (Wert:
  Design-Entscheidung, §13 OF-A-2). Alle Aufträge laufen über eine einzige
  geordnete Warteschlange — es sind nie zwei Töne gleichzeitig hörbar
  (REQ-022 AC3), auch nicht über Rundengrenzen hinweg (S3).
- **Großer Tonumfang:** Beim Standardbereich (13 Töne) ist Voll-Dekodierung
  unkritisch. Für deutlich größere Bereiche sieht die Architektur einen
  Schwellwert vor: darüber wird bedarfsgesteuert dekodiert (Ton beim ersten
  Druck, mit laufender Hintergrund-Vorbereitung des Rests), damit Startzeit und
  Speicherverbrauch begrenzt bleiben. Der konkrete Schwellwert ist eine
  Design-Entscheidung (§13, OF-A-4). Dekodierte Puffer bleiben pro Ton
  zwischengespeichert, ein Bereichswechsel dekodiert nur neue Töne.
- **Fehlende/nicht ladbare Datei** (REQ-020 AC2): Der Tondaten-Katalog kennt
  den Bestand aus dem Build-Manifest; zusätzlich behandelt die Audio-Engine
  Dekodierfehler je Ton. Betroffene Töne werden markiert: Taste zeigt
  verständliche Meldung/ist deaktiviert, der Ton ist aus Spiel und
  Bereichsauswahl ausgeschlossen (kein stummer Tastendruck).
- **Browser-Autoplay-Restriktion:** Browser sperren Audioausgabe bis zur
  ersten Nutzerinteraktion. Die App „entsperrt" den Audio-Kontext beim ersten
  Tastendruck bzw. Spielstart (beides Nutzergesten — CONSTRAINT, kein
  Anforderungsgegenstand).
- **Tondaten-Bundling:** Der Build erzeugt aus dem `assets`-Verzeichnis ein
  Manifest (Ton → Dateipfad) und nimmt die MP3s ins Bundle auf. Eine
  nachgetragene MP3 nach Konvention REQ-021 wird beim Neubau automatisch
  verfügbar (NFR-006) — ohne Anpassung der Anwendungslogik. Abweichende oder
  doppelt belegte Dateinamen können beim Build geprüft werden (stützt OF-R2-1).

---

## 8. PWA, Bereitstellung und Session-Modell

- **Installierbarkeit (REQ-002, Soll):** Web-App-Manifest (Name, Icons,
  Standalone-Modus) plus minimaler Service Worker; erzeugt und aktualisiert
  durch das PWA-Build-Plugin. AC1 (Installationsmöglichkeit) und AC2
  (Standalone-Start) werden darüber abgedeckt; AC3 (identischer Funktionsumfang)
  folgt daraus, dass PWA und Browser-Laufzeit identisch sind.
- **Offline-Fähigkeit (NFR-003, Kann):** Der Service Worker precacht App-Shell
  und Tondaten bei der Installation. Offline entsteht damit als Nebenprodukt
  der Installierbarkeit ohne eigenen Aufwand. Fällt der Gesamt-Tonbestand
  künftig sehr groß aus, kann auf bedarfsgesteuertes Runtime-Caching
  umgestellt werden (reine Infrastrukturänderung, siehe Trade-off §12).
- **Kein Server zur Laufzeit (NFR-005):** Nach dem Laden entsteht kein
  Netzwerkverkehr; keine Anmeldung, keine personenbezogenen Daten.
- **Session-Modell (REQ-056):** „Sitzung" = Lebensdauer der App-Instanz im
  Speicher. Es existiert keinerlei Persistenz (kein localStorage, kein
  IndexedDB, keine Cookies): Schließen, Neuladen oder Tab-Wiederherstellung
  ergibt Zähler 0/0 und Standard-Tonumfang F3–F4 (REQ-035). Der Service-Worker-
  Cache hält nur **statische Ressourcen**, nie Zustand — Cache und Session-Modell
  widersprechen sich nicht.

---

## 9. Responsivität und Bedienung

- **Tastatur-Layout (REQ-010/012, REQ-061):** Piano-Anordnung als eigenes,
  horizontal scrollbares Tastaturelement; Tasten haben eine feste logische
  Mindestbreite (Touch-Zielgröße, NFR-004) — ein größerer Tonumfang verlängert
  die Tastatur und macht sie scrollbar, statt Tasten unter das Mindestmaß zu
  verkleinern (REQ-061 AC2); ein kleinerer vergrößert die Tasten bis zur
  verfügbaren Breite (REQ-012 AC2). Kopfzeile mit Zählern und Steuerung bleibt
  fest sichtbar (REQ-052 AC1).
- **Eingabe:** Pointer Events (pointerdown) vereinfachen Maus und Touch
  (REQ-013 AC1); ein gehaltener Finger löst genau einen Tastendruck aus — kein
  Auto-Repeat, kein Doppel-Feuer aus Touch+Click (REQ-013 AC2). Hoch- und
  Querformat funktionieren durch das Kopfzeile-plus-Scrollbereich-Layout
  (REQ-061 AC3, OF-10).
- **Beschriftung (REQ-062/063):** Notennamen standardmäßig sichtbar, deutscher
  Namenssatz aus dem Tonumfang-Modell (A-3); der Toggle (REQ-063, Kann) ist
  reiner Anzeigezustand der UI ohne Persistierung (REQ-056 AC2).
- **Halbtöne-Umschalter (REQ-066):** anders als der reine Anzeigezustand der
  Beschriftung ändert er den spielbaren Vorrat (Konfigurationswechsel, S7);
  die Deaktivierung der Schwarztasten ist ein reines, aus dem Sitzungszustand
  abgeleitetes Render-Ergebnis (UI ohne eigenen Fachzustand).
- **Sprache (REQ-060, NFR-007):** Alle Beschriftungen, Meldungen und
  Fehlerformulierungen liegen zentral (ein Ort im Code), Deutsch; Meldungen
  nennen die Ursache (NFR-007).

---

## 10. Testbarkeit und Qualität

- **DOM- und Audio-freie Kernlogik:** Spiel-Zustandsmaschine, Tonumfang-Modell
  und Zähler sind reine Einheiten → Unit-Tests (Vitest) decken MVP-Kernregeln
  ab: Erstversuch-Regel (A-10), Retry-Verhalten (REQ-045), Zählregeln
  (REQ-050/051), Validierung (REQ-031), Zielton-Abwechslung (REQ-044),
  Abbruch-Regeln (REQ-064: Zähler unverändert, keine neue Runde, Feedback
  gelöscht) und Lösen im freien Spiel (REQ-065: Stopp-Effekt, AA-6) sowie
  Halbtöne-Umschalter (REQ-066: Vorrats-Filterung,
  Konfigurationswechsel-Semantik, Start-Schutz bei < 2 spielbaren Tönen).
- **Injectierbarer Zufall:** Die Zielton-Auswahl erhält ihre Zufallsquelle als
  Parameter → deterministische Tests ohne flaky Verhalten.
- **Audio-Engine hinter schmaler Schnittstelle:** In Unit- und E2E-Tests durch
  einen Fake ersetzt (Aufträge/Aufrufe werden aufgezeichnet); echte Audio-/Latenz-
  Eigenschaften (NFR-002) werden gezielt manuell/im Gerätetest verifiziert.
- **E2E (Playwright):** Bedienflüsse Maus/Touch, Tonumfang-Wechsel inkl.
  Zurücksetzen, Halbtöne-Umschalter inkl. deaktivierter Schwarztasten,
  PWA-/Offline-Grundverhalten auf Chromium; audiofreie Assertions
  über den Fake-Audio-Adapter.

---

## 11. Sicherheit und Datenschutz

Keine Nutzerdaten, keine Anmeldung, keine Netzwerkaufrufe zur Laufzeit
(NFR-005); keine Secrets im Client-Bundle. Der Service Worker cached
ausschließlich First-Party-Ressourcen. Risikoarmes Profil — keine weiteren
Maßnahmen erforderlich.

---

## 12. Entscheidungen und Trade-offs

| #   | Entscheidung                                                                                                                                                                | Verworfen / Alternative                                                                                                                                                                                        | Begründung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Kein UI-Framework (Vanilla TS)                                                                                                                                              | React/Vue/Svelte                                                                                                                                                                                               | Für eine Ansicht mit einer Zustandsmaschine bringt Framework-Rendering keinen Mehrwert; höhere Komplexität und Bundle-Größe wären unverhältnismäßig. Rückkehrpfad bleibt offen, da die UI nur über den App-Kern gekoppelt ist.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| E2  | TypeScript + Vite                                                                                                                                                           | Plain JS ohne Build; import maps                                                                                                                                                                               | MP3-Bundling, Manifest-Generierung, Minifizierung und PWA-Integration wären manuell zu bauen; Vite ist hierfür der etablierte Standard mit minimalem Konfigurationsaufwand (REQ-020, OF-2, NFR-006).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| E3  | Web Audio API mit Vor-Dekodierung                                                                                                                                           | HTMLAudioElement je Ton                                                                                                                                                                                        | HTMLAudio hat auf Mobilgeräten variable, teils > 200 ms Latenzen und keine zuverlässige Ablöse-/Sequenz-Kontrolle (REQ-022, REQ-042, NFR-002). Dekodierte Puffer erfüllen NFR-002 mit deutlichem Abstand. Tonsynthese (WebAudio-Oszillatoren) scheidet inhaltlich aus: REQ-020 verlangt Aufnahmen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| E4  | Effekt-basierte Zustandsmaschine statt Flags                                                                                                                                | Ad-hoc-Booleans (`isPlaying`, `hasWrongAttempt`, …)                                                                                                                                                            | Die Erstversuch-Regel (A-10) und Rundenlogik werden im Zustandstyp ausgedrückt; reine, deterministisch testbare Regeln; kein geteilter mutable State.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| E5  | Build-Zeit-Manifest der Tondaten                                                                                                                                            | Verzeichnisauflösung zur Laufzeit (bei statischem Host nicht möglich); hartkodierte Tonliste                                                                                                                   | REQ-030 AC3 (Bereich = vorhandene Dateien) und NFR-006 (Datei ergänzen + Neubau = verfügbar) werden erfüllt, ohne Logik anzupassen; Build-Prüfung stützt die Konventions-Verifikation (OF-R2-1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| E6  | PWA mit Precache-Service Worker (Offline als Nebenprodukt)                                                                                                                  | (a) Manifest ohne Service Worker; (b) vollwertige Offline-Strategie mit Runtime-Caching                                                                                                                        | (a) erfüllt REQ-002 AC1 in Chromium-Browsern nicht; (b) ist nicht nötig, solange der Tonbestand überschaubar bleibt — Precache ist einfacher und deterministisch. Umstellung auf Runtime-Caching bleibt eine isolierte Infrastrukturänderung.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| E7  | Effekte werden vom App-Kern ausgeführt (Mediator), nicht von der Spiel-Logik selbst                                                                                         | Spiel-Logik ruft Audio/Zähler direkt auf                                                                                                                                                                       | Hält die Spiel-Logik rein und testbar; Audio-/UI-Abhängigkeiten bleiben an einer Stelle austauschbar (Test-Fake).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| E8  | Pre-Dekodierung des aktuellen Bereichs; Schwellwert für Lazy-Loading bei sehr großen Bereichen                                                                              | Alles beim App-Start dekodieren                                                                                                                                                                                | Startzeit und Speicher bleiben auch bei großem Gesamtbereich begrenzt; beim Standard F3–F4 verhält es sich wie Voll-Preload (einfachster Fall zuerst).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| E9  | **Keine fertige Library** für Audio-Wiedergabe und Tastatur-UI (Nutzerfrage 2026-10-31: „Können fertige Libraries für mp3-abspielen und Klaviertastatur verwendet werden?") | Audio: Howler.js, Tone.js, SoundJS (CreateJS), Soundfont-/CDN-Sampler (`soundfont-player`, `smplr`, `tonejs-instruments`). Tastatur: qwerty-hancock, react-piano, abcjs, diverse Web-Component-/Demo-Projekte. | **Audio:** Der Bedarf (Dekodieren, Ablöse, Tonfolge, Unlock) ist zu schmal, um eine Abstraktionsschicht zu rechtfertigen. Howler.js verwaltet einen eigenen Audio-Kontext mit historischen Mobile-Latenz-Sonderfällen (NFR-002-Risiko) und bietet REQ-042-Sequenzen nicht nativ; Tone.js ist ein Synthese-/Scheduling-Framework (Overkill, deutliches Bundle-Gewicht, belastet Startzeit/Precache); Soundfont-/CDN-Sampler laden Tondaten zur Laufzeit aus fremden Quellen und kollidieren mit REQ-020/021 (eigene Dateien, Konvention, Manifest) und NFR-005 (kein Laufzeit-Netzwerk). **Tastatur:** Keine gepflegte Vanilla-Library deckt deutsche Notennamen (REQ-021/A-3), beliebigen Bereich nach Manifest (REQ-030/AA-1), Mindesttastenbreite + horizontales Scrollen (REQ-061), Pointer-Verhalten ohne Doppel-Feuer (REQ-013) und gleichmäßige Beschriftung ohne Zielton-Hervorhebung (REQ-040 AC2, REQ-062/063) ab; React-basierte widersprechen E1 und ziehen React nur für ein Widget; dormante Projekte (qwerty-hancock, SoundJS) sind für ein kleines Team ein größeres Wartungsrisiko als ~150–200 Zeilen eigener, anforderungsgerechter Code. Wartungs-/Versionsangaben basieren auf Wissensstand und sind nicht live verifiziert (OF-A-6). |

---

## 13. Architektur-Annahmen und offene Punkte

### 13.1 Architektur-Annahmen (AA-x, nicht blockierend)

| ID   | Annahme                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Begründung / Betrifft                                                                                                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AA-1 | Das Einstellungs-UI für Unter-/Obergrenze bietet genau die Tonnamen an, die im Build-Manifest existieren. Nach der in requirements.md v0.3 (A-3) geklärten Konvention umfasst der Bestand ausschließlich Kreuz-Namen (Cis/Dis/Fis/Gis/Ais); B-Namen (B/Ces/Des/…) sind enharmonische Verwechslungen und kein eigenständiger Bestandteil der Dateibenennung.                                                                                                                                            | Folgt aus REQ-030 AC3 (Auswahl auf verfügbare Töne begrenzt); die Diskrepanz REQ-030 AC2 ↔ REQ-021/A-3 ist in requirements.md v0.3 (A-3) geklärt.                                                    |
| AA-2 | Ein Tastendruck während einer laufenden Wiedergabe zählt als Versuch und bricht die laufende Wiedergabe ab; **nur der Tastenton** startet sofort (REQ-042 AC1, Nutzerentscheid 2026-10-31). Das Loslassen des letzten Kontakts wiederholt den Zielton mit derselben Ablöse (REQ-042 AC2); im freien Spiel stoppt das Lösen des letzten Kontakts den klingenden Tastenton — es ertönt kein zusätzlicher Ton (REQ-065 AC2, v0.5; siehe AA-6).                                                            | REQ-041 AC1 (jeder Druck ist Versuch) + Geist von REQ-022 (nie Überlagerung); Ablöse in beide Richtungen. Einheitliches Verhalten, keine Eingabesperre.                                              |
| AA-3 | „Sitzung" = Lebensdauer der App-Instanz im Speicher; Neuladen/Schließen/Wiederherstellung beendet sie.                                                                                                                                                                                                                                                                                                                                                                                                 | REQ-056 AC1 (Zähler 0, Standard-Tonumfang nach erneutem Öffnen) ist ohne Persistenz nur so erfüllbar.                                                                                                |
| AA-4 | Der Zufall für Zielton-Auswahl ist nicht kryptografisch (Standard-`Math.random`), aber als Parameter injizierbar.                                                                                                                                                                                                                                                                                                                                                                                      | Keine Sicherheitsrelevanz; Testbarkeit (§10).                                                                                                                                                        |
| AA-5 | Der Abbrechen-Knopf (REQ-064) ist **kein Spiel(neu)start**: Er beendet das laufende Spiel zurück ins freie Spiel, ohne Zähler zurückzusetzen („insgesamt" behält die abgebrochene Runde, „richtig erkannt" wie bewertet), ohne eine automatische neue Runde zu beginnen und ohne Bestätigungsdialog; ein ausstehender Start (`startPending`) wird mit abgebrochen.                                                                                                                                     | REQ-064 (D1–D6); bewusste Abgrenzung zum Spiel(neu)start REQ-047/A-11 (Zähler-Reset) und zum automatischen Rundenweiterlauf (REQ-044); REQ-056 AC2.                                                  |
| AA-6 | Halten/Loslassen im freien Spiel ist **monophon** (REQ-022 AC3 bleibt): Der **zuletzt gedrückte** Ton klingt (Ablöse), das Lösen des **letzten** gehaltenen Kontakts stoppt die Wiedergabe vollständig; Polyphonie (mehrere Töne gleichzeitig) ist ausdrücklich nicht im Scope.                                                                                                                                                                                                                        | REQ-065 (D7–D10); Scope §2 des Requirements-Dokuments; das Stoppen nutzt die bestehende Ausblend-/Interrupt-Mechanik der Engine (D8) und bleibt Maschinen-/Core-Entscheidung (D10, `doc/design.md`). |
| AA-7 | Der Halbtöne-Umschalter (REQ-066) ist ein **Konfigurationswechsel** wie der Tonumfang-Wechsel (REQ-032 AC2/A-11) und braucht **keine erneute Bereichsvorbereitung**: `prepareRange` dekodiert stets den vollen Bereich, der Puffer-Cache hält alle Bereichstöne — der automatische Neustart kann daher synchron mit dem bereits zentral gefilterten Vorrat erfolgen (S7). Während einer laufenden Vorbereitung übernimmt deren Abschluss die Auflösung (zentraler Filter respektiert die Umschaltung). | REQ-066 (E2–E4); S7, §6                                                                                                                                                                              |

### 13.2 Offene Punkte (OF-A-x, nicht blockierend)

| ID         | Punkt                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Betrifft         | Wo zu entscheiden                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ~~OF-A-1~~ | **Erledigt (requirements.md v0.3):** REQ-033 ist jetzt formal in `doc/requirements.md` §5.4 definiert („Tonumfang bestimmt Zufallsbereich des Spiels", Muss, mit AC1–AC3). Der Architektur-Verweis auf die Zielton-Ziehung in der Spiel-Logik (§6) bleibt valide; keine fachliche Anpassung.                                                                                                                                                                                                                                                                                               | REQ-033, REQ-040 | — (gelöst durch Requirements-Engineer, v0.3)                                                                           |
| OF-A-2     | **Pausen-/Abstandsgestaltung innerhalb geordneter Tonfolgen** (Slot-Sequenz der Engine-Infrastruktur; im normalen Spielflow einstellig seit Nutzerentscheid 2026-10-31, REQ-042 — damit für den Spielablauf ohne Belang).                                                                                                                                                                                                                                                                                                                                                                  | REQ-042, REQ-044 | Design-Phase: konkreter Wert (Empfehlung: kurze feste Pause, ~0,3–0,5 s, im Spiel feinjustierbar).                     |
| OF-A-3     | **Gesamtbereich der Tondaten** (maximal unterstützter Tonumfang) ist nicht festgelegt; er ergibt sich aus den vorhandenen MP3-Dateien (REQ-030 AC3).                                                                                                                                                                                                                                                                                                                                                                                                                                       | REQ-020, REQ-030 | Mit OF-R2-1 zusammen klären, sobald die realen Dateien vorliegen; Architektur ist davon unabhängig (Manifest steuert). |
| OF-A-4     | **Schwellwert für Lazy-Dekodierung** bei sehr großem Tonumfang (ab wie vielen Tönen bedarfsgesteuert statt Voll-Preload).                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | §7 Audio         | Design-Phase (Konstante, messbar über Startzeit/Speicher).                                                             |
| OF-A-5     | **Eingabehilfen/Bedienung über physische Tastatur** ist nicht spezifiziert.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | REQ-013          | Als out of scope behandelt (Scope nennt nur Maus und Touch); falls gewünscht, als neue Anforderung aufnehmen.          |
| OF-A-6     | **Rückfalloption Audio-Library (Nutzerfrage „fertige Libraries?", 2026-10-31, evaluiert in E9):** Falls Gerätetests (NFR-002 auf Mobilgeräten) Latenz-/Stabilitätsprobleme der eigenen Audio-Engine zeigen, ist Howler.js als Ersatz hinter der bestehenden AudioEngine-Schnittstelle vorgesehen (isoliert austauschbar, E7). Vor Aktivierung: Wartungsstand live auf npm/GitHub verifizieren. Vorbehalt: Die Library-Bewertung in E9 basiert auf Wissensstand — in dieser Umgebung war keine Webrecherche möglich; da keine Library integriert wird, entsteht daraus aktuell kein Risiko. | NFR-002, §7, E9  | Implementierung/Gerätetest (nur bei Bedarf)                                                                            |
| —          | Verifikationspunkte aus dem Requirements-Dokument: **OF-R2-2** (Standard-Tonumfang F3–F4) ist vom Nutzer bestätigt und in `doc/requirements.md` v0.3 eingetragen (§13.3 D4). Fortbestehend: **OF-R2-1** (MP3-Benennung anhand der realen Dateien).                                                                                                                                                                                                                                                                                                                                         | REQ-021, REQ-035 | OF-R2-1: Nutzer/Requirements-Engineer; bis dahin Arbeitsannahme.                                                       |

### 13.3 Architektur-Entscheidungen — entschieden (Nutzerbestätigung, 2026-10-31)

Alle vorgelegten Architektur-Entscheidungen wurden vom Nutzer bestätigt; der
Abschnitt dokumentiert sie samt geprüfter Alternativen (Verworfenes bleibt als
Trade-off-Protokoll erhalten).

- **D1 — Technologie-Stack (E1/E2):** Vanilla TypeScript + Vite, kein
  UI-Framework. **Entschieden (Nutzerbestätigung 2026-10-31).** Geprüfte
  Alternative: ein Framework (React/Vue) — kein bedarfsgerechter Vorteil.
- **D2 — PWA/Offline-Umsetzung (E6):** Service Worker mit Precache ⇒ Offline
  entsteht als Nebenprodukt, obwohl NFR-003 nur „Kann" ist.
  **Entschieden (Nutzerbestätigung 2026-10-31).** Geprüfte Alternativen: kein
  Service Worker (würde REQ-002 AC1 in Chromium gefährden); Runtime-Caching
  bei sehr großem Tonbestand.
- **D3 — Test-Tooling (§10):** Vitest + Playwright.
  **Entschieden (Nutzerbestätigung 2026-10-31).**
- **D4 — Standard-Tonumfang F3–F4 (REQ-035, A-12):** bestätigt; löst OF-R2-2
  auf der Requirements-Seite (in requirements.md v0.3 eingetragen).
  **Entschieden (Nutzerbestätigung 2026-10-31).**
- **D5 — Keine fertige Library für Audio/Tastatur (E9):** Eigene schmale
  Implementierung; Howler.js nur als definierter Rückfall (OF-A-6).
  **Entschieden (Nutzerbestätigung 2026-10-31).** Geprüfte Alternative:
  Howler.js von Anfang an integrieren — kein nachweisbarer Vorteil für
  NFR-002/REQ-022, aber Abstraktionsschicht und Drittanbieter-Wartungsrisiko
  (kleines Team).

---

## 14. Traceability — Anforderungen ↔ Architektur

| Anforderung                                                                                     | Architektur-Verortung                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REQ-001 (Browser)                                                                               | §1 Systemkontext, §2 Technologieentscheidung                                                                                                                                    |
| REQ-002 (PWA installierbar, Soll)                                                               | §8 PWA, E6                                                                                                                                                                      |
| REQ-010 (Tastatur-Darstellung)                                                                  | §3 UI/Präsentation, §9 Responsivität                                                                                                                                            |
| REQ-011 (Tastendruck spielt MP3)                                                                | §5 S1, §7 Audio-Architektur                                                                                                                                                     |
| REQ-012 (Tastaturgröße folgt Tonumfang)                                                         | §3 UI + Tonumfang-Modell, §9                                                                                                                                                    |
| REQ-013 (Maus/Touch, kein Doppel-Feuer)                                                         | §9 Eingabe (Pointer Events)                                                                                                                                                     |
| REQ-020 (MP3 je Ton im Bundle, fehlende Datei gemeldet)                                         | §3 Tondaten-Katalog, §7 (Fehlerbehandlung), E5                                                                                                                                  |
| REQ-021 (Zuordnung Datei ↔ Ton)                                                                 | §3 Tondaten-Katalog (einziger Konventions-Kenner), §7 Bundling                                                                                                                  |
| REQ-022 (Ablöseverhalten, keine Überlagerung)                                                   | §7 Wiedergabe/Warteschlange, §5 S1/S3                                                                                                                                           |
| REQ-030 (Tonumfang einstellbar)                                                                 | §3 Tonumfang-Modell, §5 S4                                                                                                                                                      |
| REQ-031 (Validierung)                                                                           | §3 Tonumfang-Modell, §5 S4, §6 Übergangstabelle                                                                                                                                 |
| REQ-032 (sofortige Anpassung; Wechsel → neues Spiel)                                            | §5 S4, §6 Übergangstabelle (A-11)                                                                                                                                               |
| REQ-033 (Tonumfang bestimmt Zufallsbereich des Spiels; definiert in requirements.md v0.3)       | Spiel-Logik §6 (Zielton-Ziehung aus aktuellem Bereich), §5 S2/S3                                                                                                                |
| REQ-035 (Standard-Tonumfang F3–F4)                                                              | §5 S5, §8 Session-Modell                                                                                                                                                        |
| REQ-040 (Zufälliger Zielton, keine Hervorhebung)                                                | §6 Zustandsmaschine, §5 S2/S3; Hervorhebung ausgeschlossen durch gleichmäßige Beschriftung (§9)                                                                                 |
| REQ-041 (Versuche)                                                                              | §6 Übergänge „Versuch"                                                                                                                                                          |
| REQ-042 (Tastenton-Priorität beim Drücken, Zielton beim Loslassen — Nutzerentscheid 2026-10-31) | §5 S3 (Drücken/Loslassen), §6 Übergangstabelle, §7 Tonfolgen, AA-2, OF-A-2                                                                                                      |
| REQ-043 (Bewertung, Erstversuch-Regel, rein visuell)                                            | §6 (A-10 im Zustand verankert), §3 UI-Feedback                                                                                                                                  |
| REQ-044 (neue Runde, anderer Zielton)                                                           | §6 Übergänge, Zielton-Ziehung ≠ vorherig                                                                                                                                        |
| REQ-045 (Retry bis richtig)                                                                     | §6 Zustand „Runde — Retry"                                                                                                                                                      |
| REQ-046 (entfallen — kein Replay)                                                               | nicht architecture-relevant; keine Komponente vorgesehen                                                                                                                        |
| REQ-047 (Spielstart per Button)                                                                 | §5 S2, §6 Übergang „Spiel starten"                                                                                                                                              |
| REQ-050/051 (Zähler)                                                                            | §3 Zähler/Statistik, §6 Effekte                                                                                                                                                 |
| REQ-052 (Zähler-Anzeige)                                                                        | §3 UI, §9 (feste Kopfzeile)                                                                                                                                                     |
| REQ-053 (Trefferquote, Kann)                                                                    | §3 Zähler/Statistik (abgeleitet, Neutral-Element)                                                                                                                               |
| REQ-054/055 (entfallen)                                                                         | nicht architecture-relevant                                                                                                                                                     |
| REQ-056 (keine Persistierung, kein Reset)                                                       | §8 Session-Modell, AA-3                                                                                                                                                         |
| REQ-060 (Deutsch)                                                                               | §9 Sprache (zentrale Texte)                                                                                                                                                     |
| REQ-061 (responsive, Scrollen, Landscape)                                                       | §9 Responsivität                                                                                                                                                                |
| REQ-062/063 (Beschriftung, Toggle)                                                              | §9 Beschriftung (Anzeigezustand)                                                                                                                                                |
| REQ-064 (Spiel abbrechen per Schaltfläche — Nutzerwunsch 2026-10-31)                            | §5 S6 (Abbruch-Fluss), §6 Übergang „Spiel abbrechen", §3 UI/App-Kern (Button, `startPending`), §10 Unit-Tests, AA-5                                                             |
| REQ-065 (Halten und Loslassen im freien Spiel — Nutzerwunsch 2026-10-31)                        | §5 S1, §6 Übergangstabelle (Lösen im freien Spiel), §7 Wiedergabe/Stopp (D8), §10 Unit-Tests, AA-6                                                                              |
| REQ-066 (Halbtöne einbeziehbar/abwählbar — Nutzerwunsch 2026-10-31)                             | §5 S7 (Umschalt-Fluss), §6 Übergangstabelle, §3 UI/App-Kern (Checkbox, zentrale Filterung, dargestellt-aber-deaktiviert), §7 (keine erneute Vorbereitung), §10 Unit-Tests, AA-7 |
| NFR-001 (Browser-Matrix)                                                                        | §2 Zielplattformen                                                                                                                                                              |
| NFR-002 (≤ 200 ms Wiedergabebeginn)                                                             | §7 Vor-Dekodierung, E3, E9 (keine Audio-Library)                                                                                                                                |
| NFR-003 (Offline, Kann)                                                                         | §8 Precache-Service Worker, E6                                                                                                                                                  |
| NFR-004 (Touch-Ergonomie)                                                                       | §9 (Mindesttastenbreite, Layout)                                                                                                                                                |
| NFR-005 (autark zur Laufzeit)                                                                   | §1, §8, §11                                                                                                                                                                     |
| NFR-006 (Tondaten erweiterbar)                                                                  | §7 Bundling/Manifest, E5                                                                                                                                                        |
| NFR-007 (verständliche deutsche Meldungen)                                                      | §3 App-Kern/UI, §9 Sprache                                                                                                                                                      |

---

## 15. Synchronisation der Doku-Trilogie

- `doc/requirements.md` v0.6 bleibt Quelle der Anforderungen; die Bereinigungs-
  punkte aus §13 (OF-A-1: REQ-033 definiert) und der Requirements-Seite
  (OF-R2-2: F3–F4 bestätigt) sind dort gelöst; der Nutzerwunsch 2026-10-31 ist
  als REQ-064 (Abbrechen-Knopf) und REQ-065 (Halten/Loslassen im freien Spiel)
  mit den Entscheidungen D1–D10 (§3.3) eingearbeitet; der Nutzerwunsch
  2026-10-31 zum Halbtöne-Umschalter ist als REQ-066 mit den Entscheidungen
  E1–E8 (§3.4) eingearbeitet.
- `doc/design.md` (v0.6) nimmt die Code-Level-Entscheidungen auf, die diese
  Architektur bewusst offenlässt: konkrete Wertetypen für Ton und Bereich,
  Effekt-/Ereignis-Formen (u. a. `gameEnded`, `keyReleased`, Stopp der
  Wiedergabe beim Lösen im freien Spiel, D10), Pausenwerte (OF-A-2),
  Lazy-Schwellwert (OF-A-4), UI-Struktur, Datei-/Modulaufteilung.
- Diese Datei wird aktualisiert, sobald sich Komponentengrenzen, Schichtung,
  Technologieentscheidungen oder das Zustandsmodell ändern.

---

## 16. Änderungshistorie

| Version | Datum      | Änderung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1     | 2026-10-31 | Erstfassung: Systemarchitektur auf Basis `doc/requirements.md` v0.2 (Systemkontext, Komponenten, Schichtung, Datenfluss, Zustandsmodell, Audio-Architektur, PWA, Traceability).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 0.2     | 2026-10-31 | **Nutzerfrage „Können fertige Libraries für mp3-abspielen und Klaviertastatur verwendet werden?" evaluiert:** Entscheidung „keine Audio-/Tastatur-Library" bestätigt und mit Evaluationsmatrix begründet (§12 E9: Howler.js, Tone.js, SoundJS, Soundfont-/CDN-Sampler; qwerty-hancock, react-piano, abcjs u. a.); §2 (Laufzeit-APIs) präzisiert; OF-A-6 neu (Rückfalloption Audio-Library + Verifikationsvorbehalt); §13.3 Pkt. 5 ergänzt; Traceability NFR-002 ergänzt. Keine Änderung an Komponenten-, Zustands- oder Audio-Architektur.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 0.3     | 2026-10-31 | **Nutzerbestätigung aller Architektur-Entscheidungen (§13.3 D1–D5: Stack E1/E2, PWA/Precache E6, Test-Tooling Vitest + Playwright, Standard-Tonumfang F3–F4, keine Library E9):** Status von „Entwurf — zur Freigabe vorgelegt" auf **Freigegeben** gesetzt; §13.3 von „DECISION NEEDED" auf „entschieden" umgestellt (Alternativen bleiben als dokumentierte Trade-offs); Basis-Hinweis und §13.2 um die OF-R2-2-Bestätigung ergänzt (Eintragung im Requirements-Dokument durch den Requirements-Engineer). OF-A-6 bleibt als dokumentierte Rückfalloption bestehen. Keine fachliche Architekturänderung.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 0.4     | 2026-10-31 | **Sync mit requirements.md v0.3 (OF-A-1/AA-1 gelöst):** OF-A-1 als erledigt markiert (REQ-033 in requirements.md §5.4 formal definiert: „Tonumfang bestimmt Zufallsbereich des Spiels", Muss, mit AC1–AC3); AA-1 auf die in v0.3 geklärte Vorzeichen-Konvention aktualisiert (Dateibenennung nur Kreuz-Namen Cis/Dis/Fis/Gis/Ais; B-Namen = enharmonische Verwechslung); Basis-Hinweis, §13.2, §13.3 (D4), §14 (REQ-033) und §15 auf requirements.md v0.3 angehoben. Status bleibt Freigegeben; keine fachliche Architekturänderung.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 0.5     | 2026-10-31 | **Nutzerentscheid 2026-10-31 — Tastenton-Priorität (REQ-042 überarbeitet; Basis requirements.md v0.4):** §5 Fluss S3 neu beschrieben (Tastenton allein beim Drücken mit Ablöse; Loslassen des letzten Kontakts → Zielton erneut, nach korrektem Versuch der neue Zielton; im freien Spiel wirkungslos); §6 Übergangstabelle um Loslassen-Zeilen ergänzt und Versuch-Zeilen auf einstellige Tastenton-Wiedergabe umgestellt; §6 Hinweise (keine Vergleichs-Sequenz mehr; Slot-Planung bleibt brachliegende Engine-Infrastruktur); §3 Audio-Engine-Zeile und §7 (Tonfolgen als brachliegende Infrastruktur) angeglichen; AA-2 präzisiert (Ablöse in beide Richtungen); §14 Traceability REQ-042 aktualisiert. Keine Änderung an Komponentengrenzen oder Schichtung; die Engine-Verträge sind unverändert (`playNotes`-Aufträge, jetzt einstellig im Normalfluss).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 0.6     | 2026-10-31 | **Nutzerwunsch 2026-10-31 — Abbrechen-Knopf + Halten/Loslassen im freien Spiel (REQ-064/REQ-065; Basis requirements.md v0.5, Entscheidungen D1–D10 §3.3):** §5 Fluss S6 neu (Abbrechen-Button → App-Kern `onGameAbort` → Maschinen-Ereignis `gameEnded` → Zustand `Inaktiv`: laufende Wiedergabe stoppt sofort (D5), ausstehender Start `startPending` verworfen (D4/D6), Feedback gelöscht, Zähler unverändert — keine automatische neue Runde, kein Bestätigungsdialog, bewusst kein Spiel(neu)start); §5 Fluss S1 zu „Halten und Loslassen im freien Spiel" erweitert (Ton klingt über die Haltedauer, monophone Ablöse beim neuen Druck; Lösen des letzten Kontakts → `keyReleased` → Stopp; Druck + sofortiges Lösen erzeugt keinen nachstartenden Ton — Stop überholt Dekodierung, D8); §5 S3 Idle-Fall angeglichen (Lösen stoppt statt „wirkungslos", Rundenverhalten unverändert D9); §6 Übergangstabelle: Lösen-im-freien-Spiel-Zeile auf Stopp umgestellt (REQ-065), Zeile „Spiel abbrechen" ergänzt, Hinweise zu freiem Spiel und Abbruch; §3 UI/App-Kern/Spiel-Logik-Verantwortlichkeiten um Abbruch-Button (dauerhaft gerendert, disabled im freien Spiel, D1/D2), Taste-lösen-Ereignis und `startPending` ergänzt — ausdrücklich keine neuen Komponenten/Bibliotheken, Audio-Engine funktional unverändert; §7 Wiedergabe-Bullet um Stopp-Fälle (Abbruch D5, Lösen im freien Spiel REQ-065, D8-Überholung) erweitert; AA-2 Idle-Fall korrigiert, AA-5 (Abbruch ohne Zähler-Reset/Bestätigungsdialog) und AA-6 (monophones Halten/Loslassen, Polyphonie out of scope) neu; §10 um Abbruch-/Löse-Regeln ergänzt; §14 Traceability REQ-064/REQ-065; §15 Sync auf requirements.md v0.5 / design.md v0.4 angehoben. Keine Änderung an Komponentengrenzen, Schichtung, Technologie- oder Engine-Verträgen. **Review-Korrektur (Code-Review 2026-10-31):** UI-Zeile §3 und Fluss S6 präzisiert — Button auch bei ausstehendem Start (`startPending`) aktiviert (D4/D6); §15 design-Verweis auf v0.5 korrigiert. |
| 0.7     | 2026-10-31 | **Nutzerwunsch 2026-10-31 — Halbtöne-Umschalter (REQ-066; Basis requirements.md v0.6, Entscheidungen E1–E8 requirements.md §3.4):** §5 Fluss S7 neu (Checkbox → App-Kern: Sitzungszustand umschalten; Runde offen ⇒ `gameEnded` + zentrale Vorrats-Neuberechnung (Bereich ∩ verfügbar ∩ Halbtöne-Einbezug) + Tastatur-Neuaufbau mit dargestellten, aber deaktivierten Schwarztasten + Wiedergabe-Stopp (S4-Präzedenzfall) + automatisches neues Spiel mit gefiltertem Vorrat bzw. Start-Schutz-Meldung bei < 2 spielbaren Tönen; idle ⇒ nur Anpassung, kein Start; laufende Vorbereitung ⇒ Abschluss rechnet über denselben Filter neu und löst `startPending`); §6 Übergangstabelle um Halbtöne-Zeilen ergänzt + Hinweis (kein eigenes Maschinen-Ereignis, DD-6-Analogon; Maschine bleibt konfigurationsfrei, DD-7); §3 Verantwortlichkeiten (UI: Halbtöne-Umschalter + Ereignis; App-Kern: zentrale Filterung, Konfigurationswechsel-Semantik; Spiel-Logik: ausdrücklich unverändert, Filter bewusst im App-Kern); §2 Widget-Liste ergänzt; §7 (volle Bereichs-Dekodierung inkl. Schwarztasten, Cache-Retention, keine erneute Vorbereitung); §9 (Deaktivierung als reine Render-Ableitung); §10 Unit-/E2E-Bullets; AA-7 neu (Konfigurationswechsel ohne erneute Vorbereitung); §14 Traceability REQ-066; §15 Sync auf requirements.md v0.6 / design.md v0.6. Ausdrücklich: keine neuen Komponenten/Bibliotheken; Maschine und Engine funktional unverändert.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
