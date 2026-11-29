# Requirements — Gehörbildungs-App (Arbeitstitel „Gehörbildung“)

|             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Version** | 1.0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| **Datum**   | 2026-11-29                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Status**  | ✅ **Freigabefähig für Architektur/Design** — Review-Runde 1 (OF-1…OF-12) und Restpunkte aus Architektur-Review (OF-A-1, AA-1) eingearbeitet; Nutzerbestätigung F3–F4 geschlossen (ehem. OF-R2-2); Nutzerentscheid 2026-10-31: Tastenton-Priorität (REQ-042 überarbeitet, A-4/OF-5 überholt); **Nutzerwunsch 2026-10-31: Abbrechen-Knopf (REQ-064) und Halten/Loslassen im freien Spiel (REQ-065) — Entscheidungen D1–D10 in §3.3**. **Nutzerwunsch 2026-10-31: Halbtöne (schwarze Tasten) im Tonumfang einbeziehen/abwählen (REQ-066) — Entscheidungen E1–E8 in §3.4 (mit Nutzer vorgeschlagen, als Default bestätigt)**; **Nutzerwunsch 2026-11-01: Statistik-Funktion — Balkendiagramm des Fortschritts, dauerhafte Speicherung der Statistik-Daten im Browser, Löschen-Knopf mit Bestätigung (REQ-067–REQ-070) — Entscheidungen F1–F8 in §3.5; OF-7/A-6 teilweise überholt — Statistik-Daten ausgenommen**; **Nutzerentscheid 2026-11-01 (§3.6): Wochenansicht bestätigt (F2), Zeitraum letzte 30 Tage (F3), Speicherort localStorage bestätigt (F5), integrierte Ansicht bestätigt (F1) — OF-R3-1 geschlossen**; **Nutzerwunsch 2026-11-28: Referenzton, der vor jedem Zielton ertönt (REQ-071) — Entscheidungen H1–H5 in §3.7**; **Nutzerwunsch 2026-11-29: Klangquelle — Soundfont-Instrumente optional wählbar (REQ-072), bewusste Ausnahme von NFR-005 (Konsistenz-Check §8)**. 1 nicht blockierender Verifikationspunkt verbleibt in §9 (OF-R2-1) |
| **Quelle**  | Feature-Wünsche des Nutzers (Originalnachrichten, Deutsch) — siehe §10 Traceability; Entscheidungen aus Nutzer-Review Runde 1 — siehe §3.1; Nutzerentscheid 2026-10-31 (Abbrechen-Knopf, Halten/Loslassen im freien Spiel) — siehe §3.3; Nutzerwunsch 2026-10-31 (Halbtöne) — siehe §3.4; Nutzerwunsch 2026-11-01 (Statistik: Balkendiagramm, Browser-Speicherung, Löschen) — siehe §3.5; Nutzerentscheid 2026-11-01 (Ansicht/Metrik/Zeitraum/Speicherort bestätigt) — siehe §3.6; Nutzerwunsch 2026-11-28 (Referenzton) — siehe §3.7; Nutzerwunsch 2026-11-29 (Klangquelle/Soundfont) — siehe §10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

---

## 1. Zweck und Zielsetzung

Die Anwendung ist ein **Gehörbildungs-Tool**: Im Browser und zusätzlich als
installierbare Web-App (PWA) verfügbar, zeigt sie eine **Klaviertastatur** an,
deren Tasten beim Drücken **vorher aufgenommene MP3-Dateien** der
entsprechenden Töne abspielen. Ein **Übungsmodus** (gestartet per Schaltfläche)
spielt zufällig einen Ton aus dem eingestellten Tonumfang vor; der Nutzer
erkennt den Ton, indem er die passende Taste drückt — bei Fehlversuchen bleibt
die Runde offen (Retry bis richtig), maßgeblich für die Statistik ist der
**erste Versuch pro Ton**. Erkannte und vorgegebene Töne werden **mitgezählt**.
Ist ein **Referenzton** gewählt, ertönt er vor jeder Zielton-Vorgabe
(REQ-071). Eine **Statistik-Ansicht**
zeigt den Fortschritt der Gehörbildung als Balkendiagramm je Kalendertag; die
Statistik-Daten werden dauerhaft im Browser gespeichert und können über einen
Knopf mit Bestätigung gelöscht werden (REQ-067–REQ-070).

## 2. Geltungsbereich (Scope)

**Im Scope:**

- Anzeige und Bedienung einer Klaviertastatur im Browser (Desktop + Mobil)
- Wiedergabe von pro Ton aufgenommenen MP3-Dateien aus dem App-Bundle (assets)
- Einstellbarer Tonumfang mit dynamischer Tastaturgröße
- Einbezug der Halbtöne (schwarze Tasten) im Tonumfang ein-/ausschaltbar;
  abgewählte Halbtöne bleiben dargestellt, sind aber deaktiviert (REQ-066)
- Referenzton aus dem Tonumfang wählbar, der vor jedem Zielton ertönt
  (Standard: „Kein Referenzton", REQ-071)
- Klangquelle wählbar: gebündelte eigene Töne (Standard) oder optionale
  Soundfont-Instrumente aus einer CDN-Quelle (REQ-072)
- Gehörbildungs-Spiel mit Button-Start, Retry-bis-richtig und Runden-Zählung
- Abbrechen-Knopf zum Beenden des laufenden Spiels (Rückkehr ins freie Spiel
  ohne Zähler-Reset, REQ-064)
- Sitzungsbezogene Zähler für richtig erkannte / insgesamt vorgegebene Töne
- Halten/Loslassen im freien Spiel wie bei einem normalen Keyboard: Ton klingt
  beim Halten, verstummt beim Lösen (REQ-065)
- Statistik-Ansicht mit Balkendiagramm in **Wochenansicht** (je Kalenderwoche, REQ-068) des Fortschritts (je Kalendertag
  „richtig erkannt“ und „insgesamt“, REQ-067/REQ-068)
- Dauerhafte Speicherung der Statistik-Daten im Browser (REQ-069)
- Löschen-Knopf für die Statistik-Daten mit Bestätigung (REQ-070)
- Installierbarkeit als Web-App/PWA (Soll)

**Nicht im Scope:**

- Nutzerkonten, Anmeldung, Server-Backend, Multi-User
- Mehrspieler-/Wettkampfmodi
- MIDI-Ein-/Ausgabe, Aufnahmefunktion in der App, Tonsynthese
- Upload eigener Tondaten zur Laufzeit (Nutzerentscheidung OF-2)
- Dauerhafte Speicherung von Zählern/Einstellungen, Reset-Button
  (Nutzerentscheidung OF-7; für Statistik-Daten teilweise überholt — der
  Statistik-Verlauf über Sitzungen hinaus ist seit dem Nutzerwunsch
  2026-11-01 im Scope, REQ-069)
- Replay-Funktion für den Zielton (Nutzerentscheidung OF-4)
- Mehrstimmigkeit (Polyphonie): gleichzeitiges Erklingen mehrerer gehaltener
  Tasten — es gilt die Monophonie mit Ablöse (Nutzerentscheid D7, §3.3)

## 3. Entscheidungen (Nutzer-Review Runde 1, 2026-10-31) und verbleibende Annahmen

### 3.1 Bestätigte Entscheidungen (ehem. OF-1…OF-12)

| Ehem. Frage | Entscheidung                                                                                                                                                                                                                                                                        | Betrifft                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| OF-1        | **Wissenschaftliche Pitch-Notation bestätigt** (C4 = mittleres C); Beispielbereich **F3–F4**. Deutsche Notennamen (H statt B, Fis/Cis/…) gelten weiterhin als Annahme (A-3).                                                                                                        | REQ-021, REQ-030, REQ-060                   |
| OF-2        | **MP3-Dateien liegen im assets-Verzeichnis** des Quellcodes und werden im Build mitverarbeitet (fest im App-Bundle); **kein Nutzer-Upload**. Benennung: deutscher Notenname + Oktave, z. B. `F3.mp3`, `Fis3.mp3` (A-2).                                                             | REQ-020, REQ-021, NFR-006                   |
| OF-3        | **Browser + PWA (installierbar)**; Offline-Fähigkeit **nicht zwingend** (Kann).                                                                                                                                                                                                     | REQ-002, NFR-003                            |
| OF-4        | Feedback **ausschließlich visuell** (kein zusätzliches akustisches Richtig/Falsch-Signal); **kein Replay-Button** (REQ-046 entfallen).                                                                                                                                              | REQ-043, REQ-046                            |
| OF-5        | ~~Vergleichswiedergabe nacheinander~~ **Überholt durch Nutzerentscheid 2026-10-31:** beim Drücken ertönt ausschließlich der Tastenton (mit Ablöse), beim Loslassen der Zielton erneut — REQ-042 in v0.4 beschreibt das neue Drücken/Loslassen-Modell.                               | REQ-042                                     |
| OF-6        | **Retry bis richtig.** Runden-basierte Zählung: Gesamt = Anzahl vorgegebener Töne (Runden); „richtig erkannt“ = Runden, deren **erster Tastendruck** korrekt war; **Fehlversuche zählen nicht** in die Gesamtsumme.                                                                 | REQ-041, REQ-043, REQ-045, REQ-050, REQ-051 |
| OF-7        | **Nur Session** für Zähler/Einstellungen, **kein Reset-Button** (REQ-034/054/055 entfallen, REQ-056 neu) — ~~nichts speichern~~ **teilweise überholt durch Nutzerwunsch 2026-11-01:** Statistik-Daten sind ausgenommen und werden dauerhaft im Browser gespeichert (REQ-069, §3.5). | REQ-050, REQ-056, REQ-069                   |
| OF-8        | UI-Sprache **nur Deutsch**.                                                                                                                                                                                                                                                         | REQ-060                                     |
| OF-9        | Ziel-Browser bestätigt; Latenz-Richtwert **200 ms** bestätigt.                                                                                                                                                                                                                      | NFR-001, NFR-002                            |
| OF-10       | **Horizontales Scrollen** der Tastatur ok; Smartphone kann waagrecht (Landscape) gedreht werden.                                                                                                                                                                                    | REQ-061, NFR-004                            |
| OF-11       | **Spielstart per Button: Ja.** Tonumfang-Wechsel während des Spiels → **neues Spiel** (Annahme A-11: neues Spiel setzt Spielzustand und Zähler zurück).                                                                                                                             | REQ-032, REQ-047, REQ-056                   |
| OF-12       | Tastenbeschriftung mit Notennamen: **Soll, standardmäßig sichtbar**; Umschaltmöglichkeit optional (REQ-063, Kann).                                                                                                                                                                  | REQ-062, REQ-063                            |

### 3.2 Verbleibende Annahmen (A-x)

| ID      | Annahme                                                                                                                                                                                                                                                                                                                                                                                                                 | Status                                                                                                                                                                               | Betrifft                  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| A-1     | UI-Sprache Deutsch; dieses Dokument ist auf Deutsch verfasst.                                                                                                                                                                                                                                                                                                                                                           | ✅ Bestätigt (OF-8)                                                                                                                                                                  | REQ-060                   |
| A-2     | Tondaten: fertige MP3-Dateien im assets-Verzeichnis, im Build gebündelt; Benennung `Notenname<Oktave>.mp3` (z. B. `F3.mp3`, `Fis3.mp3`, `H4.mp3`), deutsche Namen ohne Sonderzeichen/Umlaute.                                                                                                                                                                                                                           | 🔶 Konvention festgelegt; Verifikation über die tatsächlichen Dateien ausstehend (§9, OF-R2-1)                                                                                       | REQ-020, REQ-021          |
| A-3     | Wissenschaftliche Pitch-Notation (C4 = mittleres C) **bestätigt**; deutsche Notennamen (H statt B; Fis/Cis/Gis/Ais für die Schwarztasten) weiterhin Annahme. **Klärung (AA-1, v0.3):** Die Dateibenennung nutzt ausschließlich Kreuz-Namen (Cis, Dis, Fis, Gis, Ais); B-Vorzeichennamen (Ces, Des, Es, Ges, As, B) bezeichnen dieselben Tasten (enharmonische Verwechslung) und werden über die Kreuz-Namen abgebildet. | 🔶 Teilweise bestätigt (§9, OF-R2-1)                                                                                                                                                 | REQ-021, REQ-030, REQ-060 |
| ~~A-4~~ | ~~Die Vergleichswiedergabe erfolgt nacheinander: zuerst der vorgegebene Zielton, danach der Ton der gedrückten Taste.~~                                                                                                                                                                                                                                                                                                 | ❌ Überholt — ersetzt durch **Nutzerentscheid 2026-10-31** (Tastenton-Priorität): kein Zielton-Vergleich mehr; REQ-042 in v0.4 (Drücken = nur Tastenton, Loslassen = Zielton erneut) | REQ-042                   |
| A-5     | Bei falschem Versuch bleibt die Runde offen (Retry bis richtig); Fehlversuche zählen nicht in „insgesamt“.                                                                                                                                                                                                                                                                                                              | ✅ Bestätigt (OF-6)                                                                                                                                                                  | REQ-045, REQ-050          |
| A-6     | Zähler und Einstellungen sind sitzungsbasiert: ~~keine Persistierung~~, kein Reset-Button. **Teilweise überholt durch Nutzerwunsch 2026-11-01 (§3.5):** Zähler/Einstellungen bleiben sitzungsbasiert, kein Zähler-Reset; **Statistik-Daten sind ausgenommen und werden dauerhaft im Browser gespeichert (REQ-069)**.                                                                                                    | 🔶 Teilweise überholt (Nutzerwunsch 2026-11-01, §3.5 — Statistik-Daten ausgenommen, REQ-069; im Übrigen bestätigt OF-7)                                                              | REQ-050, REQ-056, REQ-069 |
| A-7     | Zielplattformen: Desktop (Maus) und Smartphone/Tablet (Touch) mit aktuellen Browser-Versionen.                                                                                                                                                                                                                                                                                                                          | ✅ Bestätigt (OF-9)                                                                                                                                                                  | NFR-001                   |
| A-9     | Die App läuft zur Laufzeit ohne Serverkommunikation und ohne Anmeldung.                                                                                                                                                                                                                                                                                                                                                 | ✅ Bestätigt (OF-3)                                                                                                                                                                  | NFR-005                   |
| A-10    | Eine Runde endet mit dem ersten korrekten Tastendruck; der **erste** Tastendruck einer Runde bestimmt, ob sie als „richtig erkannt“ zählt.                                                                                                                                                                                                                                                                              | ✅ Bestätigt (OF-6)                                                                                                                                                                  | REQ-041, REQ-043          |
| A-11    | Tonumfang-Wechsel während des Spiels → es beginnt ein neues Spiel; ein neues Spiel setzt Spielzustand und Zähler zurück.                                                                                                                                                                                                                                                                                                | 🔶 Als Annahme dokumentiert (OF-11)                                                                                                                                                  | REQ-032, REQ-047, REQ-056 |
| A-12    | Standard-Tonumfang beim Sitzungsstart: **F3–F4** (abgeleitet aus dem Nutzerbeispiel).                                                                                                                                                                                                                                                                                                                                   | ✅ Bestätigt durch Nutzer (OF-R2-2 geschlossen, 2026-10-31)                                                                                                                          | REQ-035                   |
| ~~A-8~~ | (entfallen — Replay wird nicht angeboten, OF-4)                                                                                                                                                                                                                                                                                                                                                                         | ❌ Entfallen                                                                                                                                                                         | —                         |

### 3.3 Nutzerentscheid 2026-10-31 / mit Nutzer geklärt: Abbrechen-Knopf und Halten/Loslassen im freien Spiel

Auslöser ist der Nutzerwunsch vom 2026-10-31 (wörtlich zitiert in §10): ein
Abbrechen-Knopf für das laufende Spiel sowie normales Keyboard-Verhalten im
freien Spiel (Ton klingt beim Halten, verstummt beim Lösen). Die folgenden
Punkte wurden mit dem Nutzer geklärt:

| ID  | Entscheidung                                                                                                                                                                                                                                                                                                   | Betrifft            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| D1  | Deutsche Beschriftung (z. B. „Spiel abbrechen“; endgültige Formulierung gemäß texts.ts-Konvention), platziert neben dem Start-Button im Steuerungsbereich.                                                                                                                                                     | REQ-064 AC1         |
| D2  | Button dauerhaft gerendert (kein Layout-Shift, Render-Verhalten wie beim Labels-Toggle), aber **deaktiviert im freien Spiel ohne ausstehenden Start**; **aktiviert während einer offenen Runde** (Versuch/Retry) **oder bei ausstehendem Start** (`startPending`, siehe D4/D6); zugänglicher Disabled-Zustand. | REQ-064 AC2         |
| D3  | Abbrechen setzt **keine Zähler zurück** und entfernt die abgebrochene Runde nicht nachträglich („insgesamt“ behält sie, „richtig erkannt“ unverändert); Feedback wird durch die Rückkehr ins freie Spiel gelöscht; kein Bestätigungsdialog.                                                                    | REQ-064 AC5/AC6/AC7 |
| D4  | Abbrechen bricht einen ausstehenden Start ab (startPending wird verworfen), sodass danach kein verzögerter Spielstart mehr ausgelöst wird.                                                                                                                                                                     | REQ-064 AC8         |
| D5  | Abbrechen stoppt eine laufende Wiedergabe sofort (stopPlayback).                                                                                                                                                                                                                                               | REQ-064 AC4         |
| D6  | Abbrechen während Vorbereitung/startPending → zurück ins freie Spiel, es startet nichts (siehe D4).                                                                                                                                                                                                            | REQ-064 AC8         |
| D7  | Halten-Spiel ist **monophon**: REQ-022 AC3 bleibt; mehrere gehaltene Tasten → der zuletzt gedrückte Ton klingt (Ablöse); Lösen des **letzten** gehaltenen Kontakts stoppt alles. Polyphonie ist ausdrücklich nicht im Scope.                                                                                   | REQ-065 AC4         |
| D8  | Stoppen beim Lösen nutzt die bestehende Ausblend-Interrupt-Mechanik der Engine; stopPlayback überholt noch dekodierende Druck-Aufträge (Druck + sofortiges Lösen → kein nachstartender Ton).                                                                                                                   | REQ-065 AC3         |
| D9  | Verhalten während offener Runde unverändert (Drücken = nur Tastenton; Lösen des letzten Kontakts = Zielton-Wiederholung gemäß REQ-042); Halten/Loslassen gilt nur im freien Spiel.                                                                                                                             | REQ-065 AC5         |
| D10 | Wiedergabe-Entscheidungen bleiben im Maschinen-/Core-Muster: Lösen im freien Spiel stoppt den klingenden Ton via stopPlayback (Implementierungsdetail in doc/design.md — Anforderungen bleiben verhaltensbezogen).                                                                                             | REQ-065 AC2         |

### 3.4 Nutzerwunsch 2026-10-31 / mit Nutzer vorgeschlagen, als Default bestätigt: Halbtöne (schwarze Tasten) einbeziehen

Auslöser ist der Nutzerwunsch vom 2026-10-31 (wörtlich zitiert in §10); die
Punkte wurden mit dem Nutzer vorgeschlagen und als Default bestätigt
(überschreibbar).

| ID  | Entscheidung                                                                                                                                                                                                                                                                                                                           | Betrifft                                            |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| E1  | Checkbox im Steuerungsbereich neben den Tonumfang-Selects (REQ-063-Muster: Eingabefeld + Beschriftungstext), deutsche Beschriftung gemäß texts.ts-Konvention (z. B. „Halbe Noten (schwarze Tasten) einbeziehen“); Standardzustand eingeschaltet; nur sitzungsbasiert, nicht persistiert (REQ-056), nach Neuladen wieder eingeschaltet. | REQ-066 AC1; REQ-063, REQ-056, REQ-060              |
| E2  | Abwahl ⇒ schwarze Tasten des aktuellen Tonumfangs nicht spielbar (kein freier Klang, nie Zielton); der spielbare Vorrat wird zentral im App-Kern gefiltert (Bereich ∩ verfügbar ∩ Halbtöne-Einbezug).                                                                                                                                  | REQ-066 AC2; REQ-033 AC2, REQ-040 AC3               |
| E3  | Abgewählte schwarze Tasten bleiben dargestellt, sind aber deaktiviert (`disabled`, keine Zeiger-/Tastaturbedienung, deutlich reduzierte Darstellung, zugänglicher Disabled-Zustand); bewusster Unterschied zu „nicht verfügbar“ (REQ-020 AC2: bedienbar mit Meldung); Tastatur-Signatur umfasst die Umschaltung.                       | REQ-066 AC3; REQ-020 AC2, REQ-010/012 (unverändert) |
| E4  | Umschalten während laufenden Spiels folgt REQ-032 AC2/A-11: Spiel endet, neues Spiel mit dem gefilterten Vorrat beginnt automatisch (Zähler-Reset über den Spielstart-Übergang); laufende Wiedergabe stoppt; ohne laufendes Spiel nur Anpassung, kein Start.                                                                           | REQ-066 AC4; REQ-032 AC2, A-11                      |
| E5  | Validierung der Grenzen unverändert (REQ-031); < 2 spielbare Töne ⇒ bestehender Start-Schutz (Meldung, kein Start, kein Zähler-Reset).                                                                                                                                                                                                 | REQ-066 AC5; REQ-031                                |
| E6  | Priorität Muss (MVP §7); Datumsstempel „Nutzerwunsch 2026-10-31“.                                                                                                                                                                                                                                                                      | §7, §10, §11                                        |
| E7  | Dokumentversionen: requirements v0.6 / architecture v0.7 / design v0.6.                                                                                                                                                                                                                                                                | §10 (Nachbar-Verweise)                              |
| E8  | Testabdeckung gemäß design.md §12 (Unit + E2E; Details in design.md, nicht hier).                                                                                                                                                                                                                                                      | design.md §12                                       |

### 3.5 Nutzerwunsch 2026-11-01 / mit Nutzer vorgeschlagen, als Default bestätigt/gesetzt: Statistik mit Balkendiagramm, Browser-Speicherung und Löschen

Auslöser ist der Nutzerwunsch vom 2026-11-01 (wörtlich zitiert in §10); die
Punkte wurden mit dem Nutzer vorgeschlagen und als Default bestätigt bzw.
gesetzt. Der Wunsch überholt die Entscheidung OF-7/A-6 („nur Session“)
**teilweise**: Zähler und Einstellungen bleiben sitzungsbasiert (REQ-056) —
ausdrücklich ausgenommen sind nur die **Statistik-Daten**, die dauerhaft im
Browser gespeichert werden (REQ-069).

| ID  | Entscheidung                                                                                                                                                                                                                                                                                                                                                                       | Betrifft                 |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| F1  | Eigene **Statistik-Ansicht** in der App, per Knopf aus der Hauptansicht erreichbar, Rückkehr-Knopf zurück in die Hauptansicht — statt eines echten Browser-Popups/eigenen Fensters. Begründung: PWA-Standalone (kein Fensterkonzept), Mobilgeräte, geteilter App-Zustand. **Offene Nutzerfrage:** echtes separates Fenster vs. integrierte Ansicht (Default: integrierte Ansicht). | REQ-067, REQ-068         |
| F2  | Metrik: je **Kalendertag** (lokale Zeitzone) zwei Balken „richtig erkannt“ und „insgesamt“; Basis sind die unveränderten Zählregeln (REQ-050/051, A-10). **Offene Nutzerfrage:** alternativ/ergänzend Trefferquote oder Wochenansicht (Default: Tages-Balken).                                                                                                                     | REQ-068, REQ-069         |
| F3  | **Alle** gespeicherten Tage aufsteigend anzeigen, keine Kappung der Historie. **Offene Nutzerfrage:** Zeitraum-Begrenzung (z. B. letzte 30 Tage; Default: unbegrenzt).                                                                                                                                                                                                             | REQ-068                  |
| F4  | Löschen **nur nach Bestätigung** (Inline-Bestätigung oder Dialog — Ausgestaltung in doc/design.md); zerstörerische Aktion — bewusster Gegensatz zum Abbrechen-Knopf ohne Bestätigung (REQ-064 AC7, D3).                                                                                                                                                                            | REQ-070                  |
| F5  | Speicherort: **localStorage** des Browsers (geräte-/browserbezogen, kein Konto). **Offene Nutzerfrage:** IndexedDB (Default: localStorage).                                                                                                                                                                                                                                        | REQ-069                  |
| F6  | Schreiben **unmittelbar nach jeder Zähler-Änderung** (Rundenabschluss); das freie Spiel schreibt nichts (Zähler ändern sich nur im Spiel).                                                                                                                                                                                                                                         | REQ-069 AC1              |
| F7  | **Leeransicht** mit verständlicher deutscher Meldung statt leerem Diagramm, wenn kein Bestand existiert (nie gespeichert oder gelöscht).                                                                                                                                                                                                                                           | REQ-068 AC4, REQ-070 AC3 |
| F8  | Testabdeckung gemäß design.md §12 (Unit + E2E; Details in design.md, nicht hier).                                                                                                                                                                                                                                                                                                  | design.md §12            |

### 3.6 Nutzerentscheid 2026-11-01: Offene Statistik-Fragen bestätigt (OF-R3-1 geschlossen)

Der Nutzer hat die in §3.5 als Defaults gesetzten Punkte entschieden
(„1. Integrierte Ansicht — 2. Wochenansicht — 3. Ja, letzte 30 Tage — 4. Was besser ist“; Speicherort-Frage vom Bearbeiter zugunsten localStorage
entschieden und begründet):

| ID | Entscheidung | Betrifft |
| --- ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| G1 | **Integrierte Ansicht bestätigt (F1 geschlossen):** die Statistik bleibt eine Ansicht in der App (Rückkehr-Knopf), kein echtes Browser-Fenster. | REQ-067 |
| G2 | **Wochenansicht (F2 überarbeitet):** das Balkendiagramm aggregiert die Tageswerte je **Kalenderwoche** (ISO-8601, Wochenwechsel Montags) — je Woche zwei Balken „richtig erkannt“/„insgesamt“ mit deutscher Beschriftung (z. B. „KW 44“); Wochen ohne Daten erscheinen nicht. Die Zählbasis bleibt unverändert (REQ-050/051, A-10). | REQ-068 AC1 |
| G3 | **Zeitraum letzte 30 Tage (F3 überarbeitet):** das Diagramm und der gespeicherte Bestand umfassen die **letzten 30 Tage** (inklusive heutigem Tag); ältere Tageswerte werden beim Speichern entfernt (REQ-069 AC1). | REQ-068 AC3, REQ-069 AC1 |
| G4 | **Speicherort localStorage bestätigt (F5 geschlossen):** bei diesem Nutzungsprofil (kleine Tageswerte, synchrones Schreiben nach jeder Zähler-Änderung) ist localStorage die bessere Wahl; IndexedDB brächte nur asynchrone Komplexität. Der Speicher bleibt hinter dem Vertrag austauschbar (OF-A-7). | REQ-069 AC3 |

### 3.7 Nutzerwunsch 2026-11-28 / mit Nutzer geklärt: Referenzton vor dem Zielton

Auslöser ist der Nutzerwunsch vom 2026-11-28 (wörtlich zitiert in §10): eine
Einstellung für einen Referenzton, der aus dem Tonumfang wählbar ist und immer
vor jedem Ton angespielt wird. Die folgenden Punkte wurden mit dem Nutzer
geklärt (Vorschläge des Bearbeiters als Default bestätigt):

| ID  | Entscheidung                                                                                                                                                                                                                                                                                                          | Betrifft      |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| H1  | Geltungsbereich: der Referenzton ertönt **nur vor dem Zielton** — beim Rundenstart und bei der Zielton-Wiederholung beim Loslassen (REQ-042 AC2). Gedrückte Tasten bleiben unverändert: Versuche (REQ-041/042) und das freie Spiel (REQ-011/065) spielen ausschließlich den Tastenton — auch mit aktivem Referenzton. | REQ-071 AC2   |
| H2  | Standard **„Kein Referenzton"**: das bisherige Verhalten bleibt erhalten, bis ein Referenzton gewählt wird; die Option „Kein Referenzton" existiert und ist der Sitzungsstart-Zustand; nur sitzungsbasiert, nicht persistiert (REQ-056).                                                                              | REQ-071 AC1   |
| H3  | Verliert der gewählte Referenzton seine Spielbarkeit (Tonumfang-Wechsel außerhalb des neuen Bereichs, Halbtöne-Abwahl, Dateifehler REQ-020), fällt die Einstellung auf „Kein Referenzton" zurück; eine Meldung ist dafür nicht zusätzlich erforderlich (der auslösende Vorgang meldet sich selbst).                   | REQ-071 AC5   |
| H4  | Priorität Muss (MVP §7); Datumsstempel „Nutzerwunsch 2026-11-28".                                                                                                                                                                                                                                                     | §7, §10       |
| H5  | Testabdeckung gemäß design.md §12 (Unit + E2E; Details in design.md, nicht hier).                                                                                                                                                                                                                                     | design.md §12 |

## 4. Begriffe und Konventionen

- **Tonumfang:** Unterster und oberster Ton, der auf der Tastatur sichtbar,
  spielbar und im Spiel vorgegeben werden kann (Beispiel des Nutzers: „F3–F4“).
- **Oktav-Notation:** Wissenschaftliche Pitch-Notation, C4 = mittleres C (bestätigt, OF-1).
- **Notennamen:** Deutsche Konvention (C, Cis, D, Dis, E, F, Fis, G, Gis, A, Ais, **H**, B);
  H statt B, Fis/Cis statt F#/C# — als Annahme A-3 dokumentiert (Verifikation §9).
- **Halbe Noten (Nutzerterminus):** die schwarzen Tasten der Klaviatur —
  Kreuz-Töne Cis/Dis/Fis/Gis/Ais gemäß A-3; im Umschalter REQ-066 so beschriftet.
- **Deaktiviert (REQ-066):** dargestellte, aber nicht bedienbare Taste
  (`disabled`) — bewusst unterschieden von „nicht verfügbar“ (REQ-020 AC2:
  bedienbar mit Meldung bei Dateifehler).
- **Runde:** Eine Vorgabe eines Zieltons von dessen Abspielen bis zum ersten
  korrekten Tastendruck (der die Runde beendet).
- **Versuch/Fehlversuch:** Tastendruck während einer offenen Runde; ein
  Fehlversuch trifft nicht den Zielton und zählt nicht in „insgesamt“.
- **Neues Spiel:** Durch Schaltfläche (REQ-047) oder Tonumfang-Wechsel
  (REQ-032, A-11) ausgelöster Neubeginn; setzt Spielzustand und Zähler zurück.
- **Abbrechen:** Beenden des laufenden Spiels per Schaltfläche (REQ-064);
  Rückkehr ins freie Spiel, ohne Zähler zurückzusetzen und ohne automatische
  neue Runde (D3/D5, §3.3).
- **Freies Spiel:** Zustand ohne laufendes Spiel/offene Runde; die Tastatur
  verhält sich wie ein normales Keyboard — der Ton klingt, solange die Taste
  gehalten wird, und verstummt beim Lösen (REQ-065).
- **Kalenderwoche (REQ-068):** ISO-8601-Woche (Beginn Montag; die Woche mit
  dem ersten Donnerstag des Jahres ist KW 1); Beschriftung deutsch („KW 44“).
  Die Wochenaggregation bildet die Tageswerte (lokale Zeitzone) ab — ein
  Mitternacht überschreitender Tag gehört zur Woche seines Datums.
- **30-Tage-Fenster (G3):** der Zeitraum der letzten 30 Tage inklusive des
  heutigen Tags; begrenzt Anzeige (REQ-068) und Speicherbestand (REQ-069).
- **Statistik-Daten:** die dauerhaft im Browser gespeicherten Tageswerte
  „richtig erkannt“ und „insgesamt“ je Kalendertag (REQ-069) — bewusst
  unterschieden von den sitzungsbasierten Zählern (REQ-050/051, REQ-056).
- **Zielton:** Der zufällig gewählte Ton, den der Nutzer im Übungsmodus erkennen soll.
- **Referenzton (REQ-071):** Ein frei wählbarer Ton aus dem Tonumfang, der dem
  Zielton bei jeder Vorgabe vorausgeht (Reinton-Referenz für relatives Hören);
  Standard ist „Kein Referenzton" (H2) — gedrückte Tasten erhalten keinen
  Referenzton (H1).
- **Soundfont (REQ-072):** Sammlung voraufgenommener Instrumenten-Töne in einem
  standardisierten Format (hier: MIDI.js-Soundfonts der Collection `MusyngKite`
  des CDN `gleitz/midi-js-soundfonts`); Töne sind über die MIDI-Nummer
  adressiert (Keyrange A0–C8, schwarze Tasten mit b-Vorzeichnungen geschrieben)
  und werden zur Laufzeit pro Ton geladen und dekodiert.
- **Muss / Soll / Kann:** Priorisierung nach MoSCoW. „Muss“-Anforderungen
  bilden das MVP; „Soll“/„Kann“ erweitern es.

---

## 5. Funktionale Anforderungen

### 5.1 Feature A — Plattform & Bereitstellung

#### REQ-001 — Nutzung im Webbrowser

- **Priorität:** Muss
- **Beschreibung:** Die Anwendung muss über einen Webbrowser ohne Installation
  nutzbar sein (Aufruf über eine URL).
- **Akzeptanzkriterien:**
  - AC1: Aufruf in den unter NFR-001 gelisteten Browsern möglich, ohne dass der Nutzer etwas installieren muss.
  - AC2: Alle Funktionen (Tastatur, Tonumfang-Einstellung, Spiel, Zähler) sind im Browser verfügbar.
- **Constraints/Abhängigkeiten:** — (Basis für REQ-002)

#### REQ-002 — Installierbare Web-App (PWA)

- **Priorität:** Soll _(herabgestuft von Muss — Nutzerentscheidung OF-3)_
- **Beschreibung:** Die Anwendung ist zusätzlich zur Browser-Nutzung als
  installierbare Web-App („downloadbare Web-App“) auf Desktop und Mobilgerät
  installierbar.
- **Akzeptanzkriterien:**
  - AC1: Die App bietet eine Installationsmöglichkeit an (z. B. „Zum Startbildschirm/Homescreen hinzufügen“ bzw. Browser-Install-Prompt).
  - AC2: Nach der Installation startet die App im Stand-alone-Modus (eigenes Fenster bzw. Fullscreen ohne Browser-Leiste).
  - AC3: Nach Installation sind alle Funktionen identisch zur Browser-Variante verfügbar.
- **Constraints/Abhängigkeiten:** Offline-Fähigkeit ist optional (NFR-003, Kann — OF-3).

### 5.2 Feature B — Klaviertastatur

#### REQ-010 — Darstellung einer Klaviertastatur

- **Priorität:** Muss
- **Beschreibung:** Die Anwendung zeigt eine Klaviertastatur im üblichen
  Piano-Layout (weiße Tasten, dazwischenliegende schwarze Tasten) an.
- **Akzeptanzkriterien:**
  - AC1: Weiße und schwarze Tasten sind in korrekter Piano-Anordnung dargestellt (Schwarztasten zwischen C–D, D–E, F–G, G–A, A–H).
  - AC2: Jede dargestellte Taste entspricht genau einem Ton des aktuellen Tonumfangs.
  - AC3: Tasten außerhalb des aktuellen Tonumfangs werden nicht angezeigt.
- **Constraints/Abhängigkeiten:** Tonumfang gemäß Feature D (REQ-030 ff.).

#### REQ-011 — Tastendruck spielt MP3-Datei ab

- **Priorität:** Muss
- **Beschreibung:** Beim Drücken einer Taste wird die MP3-Aufnahme des
  entsprechenden Tons abgespielt.
- **Akzeptanzkriterien:**
  - AC1: Jede Taste spielt genau die Aufnahme ihres Tons ab (Zuordnung gemäß REQ-021).
  - AC2: Funktioniert im freien Spiel (ohne aktive Runde); während einer offenen Runde gilt das Drücken/Loslassen-Modell nach REQ-042.
  - AC3: Bedienbar per Mausklick und per Touch.
  - AC4: Im freien Spiel klingt der Ton, solange die Taste gehalten wird, und verstummt beim Lösen (Halten/Loslassen gemäß REQ-065).
- **Constraints/Abhängigkeiten:** Audio-Dateien gemäß Feature C (REQ-020 ff.); Halten/Loslassen im freien Spiel gemäß REQ-065.

#### REQ-012 — Tastaturgröße folgt dem Tonumfang

- **Priorität:** Muss
- **Beschreibung:** Basierend auf der Tonumfang-Einstellung ändert sich die
  Größe (Anzahl und Breite der dargestellten Tasten) der Tastatur.
- **Akzeptanzkriterien:**
  - AC1: Nach Änderung des Tonumfangs zeigt die Tastatur genau die Tasten zwischen Unter- und Obergrenze (inklusive Grenztöne).
  - AC2: Bei verkleinertem Tonumfang werden die Tasten breiter dargestellt (gleichbleibender Platzbedarf des Bereichs), bei vergrößertem enger.
  - AC3: Die Anzeige passt sich unmittelbar nach Bestätigen der Einstellung an (ohne Neuladen der App).
- **Constraints/Abhängigkeiten:** REQ-030, REQ-032.

#### REQ-013 — Bedienung per Maus und Touch

- **Priorität:** Muss
- **Beschreibung:** Die Tastatur muss per Maus (Desktop) und per Touch
  (Smartphone/Tablet) bedienbar sein.
- **Akzeptanzkriterien:**
  - AC1: Tastendruck löst die Wiedergabe sowohl bei Mausklick als auch bei Touch aus.
  - AC2: Auf Touch-Geräten kann keine Taste versehentlich mehrfach ausgelöst werden, wenn der Finger auf einer Taste liegen bleibt (keine unbeabsichtigte Wiederholung).
- **Constraints/Abhängigkeiten:** NFR-004 (Touch-Zielgrößen).

#### REQ-065 — Halten und Loslassen im freien Spiel (normales Keyboard-Verhalten) _(neu, Nutzerwunsch 2026-10-31)_

- **Priorität:** Muss
- **Beschreibung:** Im freien Spiel (kein Spiel läuft, keine offene Runde)
  verhält sich die Tastatur wie ein normales Keyboard: Solange eine Taste
  gehalten wird, klingt der zugehörige Ton; beim Lösen verstummt er. Gilt nur
  im freien Spiel — während einer offenen Runde bleibt das
  Drücken/Loslassen-Modell nach REQ-042 unverändert.
- **Akzeptanzkriterien:**
  - AC1: Wird eine Taste gehalten, klingt der Ton dieser Taste über die volle Haltedauer (REQ-011); vorzeitiges Verstummen erfolgt nur durch Ablöse (AC4) oder durch Lösen (AC2).
  - AC2: Beim Lösen des letzten gehaltenen Kontakts verstummt der Ton sofort (D8/D10).
  - AC3: Ein Druck, dem unmittelbar ein Lösen folgt, erzeugt keinen nachstartenden Ton — der Stop überholt noch wartende Wiedergabe-Aufträge des Drucks (D8).
  - AC4: Monophonie bleibt gewahrt (REQ-022 AC3, D7): Sind mehrere Tasten gehalten, klingt der zuletzt gedrückte Ton (Ablöse); das Lösen des letzten gehaltenen Kontakts stoppt die Wiedergabe vollständig.
  - AC5: Während einer offenen Runde gilt dieses Halten/Loslassen-Verhalten nicht: Drücken spielt ausschließlich den Tastenton, das Lösen des letzten Kontakts wiederholt den Zielton (REQ-042, D9).
- **Constraints/Abhängigkeiten:** Gilt nur im freien Spiel (D9); Polyphonie (mehrere Töne gleichzeitig) ist ausdrücklich nicht im Scope (D7, §2). Das Stoppen beim Lösen nutzt die bestehende Ausblend-Interrupt-Mechanik der Wiedergabe (D8); Wiedergabe- und Stop-Entscheidungen bleiben verhaltensspezifiziert — die technische Umsetzung (Maschinen-/Core-Muster, stopPlayback) ist Gegenstand von doc/design.md (D10).

### 5.3 Feature C — Audio und Tondaten

#### REQ-020 — MP3-Datei pro Ton im App-Bundle

- **Priorität:** Muss
- **Beschreibung:** Für jeden Ton des unterstützten Gesamtbereichs muss genau
  eine MP3-Aufnahme (ein einzelner Ton pro Datei) als Datei im
  Tondaten-Bestand der App (assets-Verzeichnis im Quellcode) vorhanden und im
  Build enthalten sein. Ein Upload von Tondaten zur Laufzeit existiert nicht
  (Nutzerentscheidung OF-2).
- **Akzeptanzkriterien:**
  - AC1: Jeder Ton des maximal unterstützten Tonumfangs besitzt eine im App-Bundle enthaltene, abspielbare MP3-Datei.
  - AC2: Fehlt die Datei eines Tons, so zeigt die App eine verständliche Meldung und spielt diesen Ton nicht (kein stummer Tastendruck ohne Rückmeldung). (Nicht zu verwechseln mit deaktivierten Schwarztasten gemäß REQ-066: jene sind bei Abwahl nicht bedienbar; nicht verfügbare Töne bleiben bedienbar und melden die Ursache.)
  - AC3: Die App bietet keine Funktion zum Hochladen oder Austauschen von Tondaten zur Laufzeit.
- **Constraints/Abhängigkeiten:** A-2 (Aufnahmen werden bereitgestellt, nicht synthetisiert); Benennung siehe REQ-021.

#### REQ-021 — Eindeutige Zuordnung Datei ↔ Ton

- **Priorität:** Muss
- **Beschreibung:** Die Zuordnung zwischen MP3-Datei und Ton erfolgt über die
  Benennungskonvention `<deutscher Notenname><Oktave>.mp3` (z. B. `F3.mp3`,
  `Fis3.mp3`, `H4.mp3`), mit Oktavangabe gemäß wissenschaftlicher
  Pitch-Notation (C4 = mittleres C).
- **Akzeptanzkriterien:**
  - AC1: Jeder Ton ist über seinen Dateinamen eindeutig einer Taste zugeordnet; deutsche Notennamen für die Schwarztasten sind Cis, Dis, Fis, Gis, Ais.
  - AC2: Die Konvention ist im Projekt dokumentiert, deckt alle Töne des Gesamtbereichs ab (inkl. Vorzeichen) und enthält keine Sonderzeichen/Umlaute in den Dateinamen.
- **Constraints/Abhängigkeiten:** A-2 (Konvention festgelegt, Verifikation über tatsächliche Dateien §9/OF-R2-1), A-3 (deutsche Namen als Annahme).

#### REQ-022 — Wiedergabeverhalten bei erneutem Drücken

- **Priorität:** Soll
- **Beschreibung:** Wird während einer laufenden Wiedergabe eine Taste gedrückt,
  beendet die App die laufende Wiedergabe und startet die Wiedergabe der neu
  gedrückten Taste (kein Überlagern mehrerer Töne).
- **Akzeptanzkriterien:**
  - AC1: Nachfolgender Tastendruck auf dieselbe Taste startet die Wiedergabe neu (Replay im freien Spiel).
  - AC2: Nachfolgender Tastendruck auf eine andere Taste stoppt die alte und startet die neue Wiedergabe.
  - AC3: Es sind nie zwei Töne gleichzeitig hörbar (die Ablöse gilt für jeden neuen Wiedergabe-Auftrag — auch für die Zielton-Wiederholung beim Loslassen, siehe REQ-042).
- **Constraints/Abhängigkeiten:** Gilt für das freie Spiel; während einer offenen Runde gilt das Drücken/Loslassen-Modell nach REQ-042 (Tastenton-Priorität beim Drücken, Zielton-Wiederholung beim Loslassen). Nutzerentscheid D7 (v0.5): Die Ablöse wirkt im freien Spiel in beide Richtungen — ein neuer Druck überholt die laufende Wiedergabe (AC2), und das Lösen des letzten gehaltenen Kontakts stoppt die klingende Wiedergabe (REQ-065 AC2).

### 5.4 Feature D — Tonumfang-Einstellung

#### REQ-030 — Einstellbarer Tonumfang

- **Priorität:** Muss
- **Beschreibung:** Die Anwendung bietet eine Einstellmöglichkeit, mit der der
  Tonumfang der Tastatur durch Angabe von Unter- und Obergrenze festgelegt
  werden kann (Beispiel des Nutzers: „F3–F4“).
- **Akzeptanzkriterien:**
  - AC1: Unter- und Obergrenze sind einzeln einstellbar (je Notenname + Oktavbezeichnung gemäß wissenschaftlicher Pitch-Notation).
  - AC2: Vorzeichen als Grenzen sind über die Kreuz-Namen (Cis, Dis, Fis, Gis, Ais) wählbar; B-Vorzeichennamen bezeichnen dieselben Tasten und sind über die Kreuz-Namen abgedeckt (Klärung AA-1, siehe A-3).
  - AC3: Die Auswahl ist auf die im App-Bundle verfügbaren Töne begrenzt; der Gesamtbereich ergibt sich aus den vorhandenen MP3-Dateien (REQ-020).
- **Constraints/Abhängigkeiten:** Notation bestätigt (OF-1); deutsche Namen als Annahme A-3.

#### REQ-031 — Validierung des Tonumfangs

- **Priorität:** Muss
- **Beschreibung:** Ungültige Tonumfangs-Eingaben werden abgelehnt; die zuvor
  gültige Einstellung bleibt wirksam.
- **Akzeptanzkriterien:**
  - AC1: Untergrenze über Obergrenze (z. B. F4–F3) wird abgelehnt und mit verständlicher Meldung quittiert.
  - AC2: Unter- und Obergrenze identisch (Tonumfang mit nur 1 Ton) wird abgelehnt, da REQ-044 einen vom vorherigen verschiedenen Folgeton erfordert (Mindestumfang: 2 Töne).
  - AC3: Bei Ablehnung bleibt die letzte gültige Einstellung aktiv.
- **Constraints/Abhängigkeiten:** Konsistenz mit REQ-044.

#### REQ-032 — Sofortige Anpassung der Tastatur

- **Priorität:** Muss
- **Beschreibung:** Nach einer gültigen Änderung des Tonumfangs passt sich die
  Tastaturgröße unmittelbar an (siehe REQ-012).
- **Akzeptanzkriterien:**
  - AC1: Änderung der Einstellung führt ohne Neuladen der App zur angepassten Tastaturdarstellung.
  - AC2: Ein Tonumfang-Wechsel während eines laufenden Spiels beendet dieses Spiel und beginnt ein **neues Spiel** — Spielzustand und Zähler werden zurückgesetzt (Annahme A-11, Nutzerentscheidung OF-11).
- **Constraints/Abhängigkeiten:** REQ-012, REQ-040, REQ-047, A-11.

#### REQ-033 — Tonumfang bestimmt Zufallsbereich des Spiels _(nachgetragen in v0.3 — in v0.2 versehentlich nicht definiert; Architektur-Review OF-A-1)_

- **Priorität:** Muss
- **Beschreibung:** Der im Übungsmodus zufällig gewählte Zielton wird
  ausschließlich aus dem aktuell eingestellten Tonumfang gezogen.
- **Akzeptanzkriterien:**
  - AC1: Der Zielton liegt immer innerhalb des aktuell eingestellten Tonumfangs (Grenztöne inklusive).
  - AC2: Jeder Ton des aktuellen **spielbaren Vorrats** (Tonumfang ∩ verfügbar ∩ Halbtöne-Einbezug, REQ-066) kann als Zielton vorgegeben werden; die Zufallsauswahl beschränkt sich nicht auf Teilbereiche.
  - AC3: Nach Änderung des Tonumfangs gilt der neue Bereich für alle nachfolgenden Runden (Tonumfang-Wechsel startet ein neues Spiel, REQ-032 AC2).
- **Constraints/Abhängigkeiten:** REQ-030, REQ-040, REQ-066; Abwechslung/kein unmittelbares Wiederholen des Zieltons ist in REQ-044 AC2 geregelt (nicht Gegenstand dieser Anforderung).

#### REQ-035 — Standard-Tonumfang beim Sitzungsstart _(neu, Review Runde 1; vom Nutzer bestätigt in v0.3)_

- **Priorität:** Muss
- **Beschreibung:** Da keine Einstellungen persistiert werden (REQ-056), startet
  die App bei jedem Sitzungsbeginn mit einem definierten Standard-Tonumfang
  von **F3–F4** (Nutzerbeispiel, vom Nutzer bestätigt — A-12).
- **Akzeptanzkriterien:**
  - AC1: Beim Öffnen der App ist der Tonumfang F3–F4 voreingestellt.
  - AC2: Der Standardwert kann über die Einstellung (REQ-030) jederzeit geändert werden.
- **Constraints/Abhängigkeiten:** A-12 (vom Nutzer bestätigt — OF-R2-2 geschlossen); REQ-056.

#### REQ-066 — Halbtöne (schwarze Tasten) einbeziehbar / abwählbar _(neu, Nutzerwunsch 2026-10-31)_

- **Priorität:** Muss
- **Beschreibung:** Neben Unter- und Obergrenze (REQ-030) entscheidet eine
  Umschaltmöglichkeit, ob die Halbtöne (schwarzen Tasten,
  Cis/Dis/Fis/Gis/Ais) mit angespielt werden. Standard: einbezogen (aktuelles
  Verhalten unverändert). Bei Abwahl bleiben die schwarzen Tasten dargestellt,
  sind aber deaktiviert.
- **Akzeptanzkriterien:**
  - AC1: Umschaltmöglichkeit (Checkbox) im Steuerungsbereich neben den Tonumfang-Selects, deutsche Beschriftung (z. B. „Halbe Noten (schwarze Tasten) einbeziehen“; endgültige Formulierung gemäß texts.ts-Konvention, E1); Standardzustand: eingeschaltet; Zustand wird nicht dauerhaft gespeichert (REQ-056) — nach Neuladen wieder eingeschaltet.
  - AC2: Bei Abwahl sind die schwarzen Tasten des aktuellen Tonumfangs nicht spielbar: kein freier Klang (REQ-011 gilt für sie nicht), und sie werden nie als Zielton vorgegeben — der Zufallsbereich des Spiels (REQ-033) umfasst sie nicht; weiße Tasten bleiben unverändert spielbar.
  - AC3: Bei Abwahl bleiben die schwarzen Tasten dargestellt (REQ-010/REQ-012 bleiben unberührt — die Tastatur zeigt weiterhin alle Tasten zwischen Unter- und Obergrenze), sind aber deaktiviert: nicht bedienbar (keine Reaktion auf Zeiger-/Tastatureingriff), deutlich reduzierte Darstellung, zugänglicher Disabled-Zustand (E1/E3).
  - AC4: Änderung der Umschaltung während eines laufenden Spiels beendet dieses und beginnt ein neues Spiel mit dem neuen Vorrat — Spielzustand und Zähler werden zurückgesetzt (wie REQ-032 AC2, A-11); eine laufende Wiedergabe stoppt; ohne laufendes Spiel wird nur die Tastatur/der Vorrat angepasst, es startet nichts.
  - AC5: Erlaubt die Kombination aus Tonumfang und Abwahl weniger als zwei spielbare Töne, greift der bestehende Start-Schutz: kein Start, verständliche Meldung (tooFewPlayableNotes); die Validierung der Grenzen (REQ-031) bleibt unverändert.
- **Constraints/Abhängigkeiten:** REQ-030/031/032/033, REQ-040/044, REQ-056, REQ-063 (Steuerelement-Muster), REQ-020 AC2 (Abgrenzung), E1–E8 (§3.4).

#### REQ-071 — Referenzton, der dem Zielton vorausgeht _(neu, Nutzerwunsch 2026-11-28)_

- **Priorität:** Muss
- **Beschreibung:** Neben Unter- und Obergrenze (REQ-030) bietet der
  Steuerungsbereich eine **Referenzton-Einstellung**: ein Ton aus dem
  aktuellen Tonumfang, der dem Zielton bei jeder Vorgabe vorausgeht
  (relative Hörempfehlung: erst Referenzton, dann der zu erkennende Ton).
  Standard ist „Kein Referenzton" — das bisherige Verhalten bleibt unverändert
  (H2). Gedrückte Tasten erhalten keinen Referenzton (H1).
- **Akzeptanzkriterien:**
  - AC1: Auswahlliste (Select) im Steuerungsbereich neben den Tonumfang-Selects mit der Option „Kein Referenzton" und den Tönen des Tonumfangs; deutsche Beschriftung gemäß texts.ts-Konvention; Standardzustand: „Kein Referenzton"; nur sitzungsbasiert, nicht persistiert (REQ-056) — nach Neuladen wieder „Kein Referenzton".
  - AC2: Ist ein Referenzton aktiv, ertönt er vor jeder Zielton-Vorgabe: beim Rundenbeginn und bei der Zielton-Wiederholung beim Loslassen (REQ-042 AC2) erklingt zuerst der Referenzton, danach der Zielton (als eine Wiedergabe-Sequenz — nie zwei Töne gleichzeitig, REQ-022). Gedrückte Tasten bleiben unverändert: Versuche (REQ-041/REQ-042) und das freie Spiel (REQ-011/REQ-065) spielen ausschließlich den Tastenton (H1).
  - AC3: Wählbar sind nur Töne des aktuellen spielbaren Vorrats (Tonumfang ∩ verfügbar ∩ Halbtöne-Einbezug, REQ-066); Optionen außerhalb sind dargestellt, aber deaktiviert (Muster REQ-066 AC3).
  - AC4: Ein Wechsel des Referenztons verändert keinen Zähler, keinen Spielzustand und keine laufende Wiedergabe; er wirkt auf die jeweils nächste Zielton-Vorgabe.
  - AC5: Verliert der gewählte Referenzton seine Spielbarkeit (Tonumfang-Wechsel außerhalb des neuen Bereichs, Halbtöne-Abwahl, Dateifehler REQ-020), fällt die Einstellung auf „Kein Referenzton" zurück (H3); die Grenz-Validierung (REQ-031) und der Start-Schutz (tooFewPlayableNotes) bleiben unverändert.
- **Constraints/Abhängigkeiten:** REQ-030, REQ-033, REQ-040, REQ-042, REQ-022 (Sequenz), REQ-056, REQ-063 (Steuerelement-Muster), REQ-066 (Vorrats-Filterung), H1–H5 (§3.7).

#### REQ-072 — Klangquelle: Soundfont-Instrumente wählbar _(neu, Nutzerwunsch 2026-11-29)_

- **Priorität:** Soll
- **Beschreibung:** Neben den gebündelten eigenen Tönen (REQ-020/021 — der
  unveränderte Standard) bietet der Steuerungsbereich eine **Klang-Einstellung**:
  die Tondaten können optional auf **Soundfont-Instrumente** umgestellt werden,
  die zur Laufzeit aus einer Soundfont-Quelle (CDN, z. B.
  `https://gleitz.github.io/midi-js-soundfonts/MusyngKite/`) geladen werden.
- **Akzeptanzkriterien:**
  - AC1: Auswahlliste (Select) im Steuerungsbereich mit der Option „Eigene Töne“ (Standard, gebündelte Töne REQ-020/021) und einer kuratierten Liste deutscher Instrumenten-Bezeichnungen gemäß texts.ts-Konvention; Standardzustand „Eigene Töne“; nur sitzungsbasiert, nicht persistiert (REQ-056) — nach Neuladen wieder „Eigene Töne“.
  - AC2: Ein Wechsel endet eine offene Runde (Runden-Zwischenstand = freies Spiel, Muster REQ-032 AC2/DD-6), stoppt die laufende Wiedergabe (DD-10) und startet nach der erneuten Bereichsvorbereitung automatisch ein NEUES Spiel mit dem neu berechneten Vorrat; ohne laufendes Spiel bleibt es beim freien Spiel (kein Autostart). Identische Auswahl ist ein No-op.
  - AC3: Nicht lieferbare Töne (Ton fehlt in der Soundfont, Dekodierfehler) werden über die unveränderte Vorrats-Maschinerie (REQ-020) aus dem spielbaren Vorrat entfernt; unter der vorherigen Quelle als beschädigt markierte Töne werden beim Wechsel rehabilitiert (Fehlermarken sind quellenbezogen).
  - AC4: Ist die Soundfont-Quelle selbst nicht ladbar (Netzwerk-, HTTP- oder Parse-Fehler), erscheint genau eine verständliche deutsche Meldung zur Ursache (NFR-007) — nicht eine Meldung je Ton; die Töne bleiben gleichwohl aus dem Vorrat entfernt, ein späterer Quellwechsel meldet einen neuen Fehlversuch erneut.
  - AC5: Die Wiedergaberegeln sind identisch zur gebündelten Quelle (Sequenz, Ablöse, REQ-022, DD-1); Soundfont-Töne werden über die MIDI-Nummer adressiert (Keyrange A0–C8); Töne außerhalb der Keyrange verhalten sich wie REQ-020 AC2.
- **Constraints/Abhängigkeiten:** REQ-020, REQ-021, REQ-022, REQ-032 (Muster), REQ-056, REQ-060/REQ-063 (Steuerelement-Muster), NFR-005 (bewusste Ausnahme: optionale Laufzeit-Netzwerklast durch die Soundfont-Quelle — Nutzerwunsch 2026-11-29, Konsistenz-Check §8).

### 5.5 Feature E — Gehörbildungs-Spiel (Übungsmodus)

#### REQ-040 — Zufälliger Zielton wird vorgegeben

- **Priorität:** Muss
- **Beschreibung:** Aus dem eingestellten Tonumfang wird zufällig ein Ton
  ausgewählt und abgespielt, ohne dass die zugehörige Taste hervorgehoben wird.
- **Akzeptanzkriterien:**
  - AC1: Beim Start einer Runde ist genau ein Zielton hörbar; ist ein Referenzton aktiv (REQ-071), ertönt er dem Zielton voraus (eine Sequenz, REQ-022).
  - AC2: Der Zielton wird vor der Antwort nicht hervorgehoben: keine Markierung der zugehörigen Taste; die gleichmäßige Tastenbeschriftung (REQ-062) verrät den Zielton nicht.
  - AC3: Der Zielton stammt aus dem aktuellen spielbaren Vorrat (REQ-033, REQ-066).
- **Constraints/Abhängigkeiten:** REQ-033; Spielstart per Schaltfläche (REQ-047); vorausgehender Referenzton gemäß REQ-071.

#### REQ-041 — Bestätigung durch Tastendruck (Versuche)

- **Priorität:** Muss
- **Beschreibung:** Der Nutzer gibt seine Vermutung ab, indem er die
  entsprechende Taste der Klaviertastatur drückt. Jeder Tastendruck während
  einer offenen Runde ist ein Versuch.
- **Akzeptanzkriterien:**
  - AC1: Jeder Tastendruck während einer offenen Runde wird als Versuch gewertet und spielt den Tastenton sofort und allein (REQ-042).
  - AC2: Die Runde endet mit dem ersten korrekten Tastendruck (A-10, REQ-045).
  - AC3: Der erste Tastendruck der Runde bestimmt, ob die Runde als „richtig erkannt“ zählt (REQ-043, REQ-051).
- **Constraints/Abhängigkeiten:** REQ-011, REQ-042, REQ-045; kein Replay vorhanden (REQ-046 entfallen, OF-4).

#### REQ-042 — Tastenton-Priorität beim Drücken, Zielton beim Loslassen _(überarbeitet — Nutzerentscheid 2026-10-31)_

- **Priorität:** Muss
- **Beschreibung:** Während einer offenen Runde hat der **Tastenton immer
  Vorrang**: Beim Drücken einer Taste wird die laufende Wiedergabe sofort
  unterbrochen (Ablöse, REQ-022) und **ausschließlich der Tastenton**
  abgespielt. Beim **Loslassen** der Taste (letzter gehaltener Kontakt) ertönt
  der vorgegebene Zielton erneut. (Nutzerentscheid 2026-10-31; ersetzt die
  frühere Vergleichswiedergabe „Zielton → Tastenton" — ehem. OF-5/A-4.)
- **Akzeptanzkriterien:**
  - AC1: Beim Drücken während einer offenen Runde ertönt **ausschließlich** der Tastenton — sofort und mit Ablöse einer laufenden Wiedergabe; kein Zielton-Vorton mehr.
  - AC2: Beim Loslassen ertönt der aktuelle Zielton erneut — mit aktivem
    Referenzton (REQ-071) ihm voraus; nach einem korrekten Druck ist es der **neue** Zielton der Folgerunde (REQ-044 AC2). Die Ablöse schneidet dabei einen noch klingenden Tastenton ab.
  - AC3: Die Bewertung und Zählung bleiben vollständig **beim Drücken** (REQ-041, REQ-043, REQ-050/051) — das Loslassen ändert keinen Spielzustand und keinen Zähler.
  - AC4: Im freien Spiel (keine offene Runde) wird **kein Zielton wiederholt**, und der Referenzton ertönt nicht vor gedrückten Tasten (H1): Drücken spielt den Tastenton (REQ-011/REQ-022); das Lösen des letzten gehaltenen Kontakts stoppt den klingenden Tastenton, sodass er verstummt (REQ-065, v0.5) — es ertönt kein zusätzlicher Ton.
  - AC5: Mehrfachkontakte („Akkord"): jeder Kontakt bleibt eigener Versuch (Ablöse lässt nur den zuletzt gedrückten Ton hörbar bleiben, REQ-022 AC3); die Zielton-Wiederholung erfolgt erst beim Lösen des **letzten** gehaltenen Kontakts. Das Loslassen einer nicht verfügbaren Taste verhält sich wie jedes Loslassen (die Runde entscheidet, nicht die Taste).
- **Constraints/Abhängigkeiten:** A-10 (Erstversuch-Regel unverändert); im freien Spiel gilt REQ-011/REQ-022 ohne Zielton — Halten/Loslassen im freien Spiel siehe REQ-065 (v0.5). Randfall (akzeptiert): Bei sehr schnellem Loslassen kann die Zielton-Wiederholung einen noch im Dekodier-Puffer wartenden Tastenton-Auftrag ablösen, sodass nur der Zielton ertönt.

#### REQ-043 — Bewertung der Antwort

- **Priorität:** Muss
- **Beschreibung:** Die App bewertet jeden Versuch und die Runde; maßgeblich
  für die Statistik „richtig erkannt“ ist der **erste** Tastendruck der Runde.
  Sie schreibt die Zähler fort (Feature F) und zeigt das Ergebnis visuell.
- **Akzeptanzkriterien:**
  - AC1: Entspricht der erste Tastendruck der Runde dem Zielton → die Runde zählt als „richtig erkannt“.
  - AC2: Weicht der erste Tastendruck vom Zielton ab → die Runde zählt als vorgegeben, aber **nicht** als „richtig erkannt“ — auch wenn ein späterer Versuch korrekt ist (A-10, OF-6).
  - AC3: Das Ergebnis des Versuchs (getroffen/verfehlt) wird **ausschließlich visuell** angezeigt; es erfolgt kein zusätzliches akustisches Richtig-/Falsch-Signal (OF-4).
- **Constraints/Abhängigkeiten:** REQ-050, REQ-051, REQ-052; A-10.

#### REQ-044 — Neue Runde nach richtiger Antwort

- **Priorität:** Muss
- **Beschreibung:** Wenn beide Töne gleich sind (korrekter Tastendruck), wird
  ein **anderer** Ton (von der App zufällig gewählt, verschieden vom bisherigen
  Zielton) abgespielt, und das Spiel beginnt die nächste Runde von vorne.
- **Akzeptanzkriterien:**
  - AC1: Nach der ersten korrekten Bestätigung startet automatisch eine neue Runde mit neuem Zielton.
  - AC2: Der neue Zielton unterscheidet sich vom Zielton der soeben abgeschlossenen Runde.
  - AC3: Vor der neuen Bewertung ist der neue Zielton hörbar (REQ-040 gilt unverändert).
- **Constraints/Abhängigkeiten:** Mindestumfang 2 Töne (REQ-031, AC2).

#### REQ-045 — Retry bis richtig _(überarbeitet, OF-6)_

- **Priorität:** Muss
- **Beschreibung:** Nach einem Tastendruck, der nicht dem Zielton entspricht,
  bleibt die Runde offen („Retry bis richtig“): Der Zielton bleibt vorgegeben,
  und der Nutzer kann erneut drücken, bis er den richtigen Ton trifft.
- **Akzeptanzkriterien:**
  - AC1: Ein Fehlversuch beendet die Runde nicht; dieselbe Runde läuft weiter, bis der Zielton getroffen wird.
  - AC2: Fehlversuche erhöhen „insgesamt“ nicht (REQ-050) und machen die Runde nicht zu einer „richtig erkannten“ Runde (REQ-043, A-10).
  - AC3: Nach dem ersten korrekten Tastendruck endet die Runde und es beginnt eine neue (REQ-044).
- **Constraints/Abhängigkeiten:** A-5, A-10; ersetzt die frühere Regel „neue Runde nach falscher Antwort“ (geändert durch OF-6).

#### ~~REQ-046~~ — Replay des Zieltons — **entfallen**

- Auf Nutzerentscheidung (OF-4, Review Runde 1) wird **kein Replay-Button**
  angeboten. Die ID ist nicht wiederverwendet; Spur in §8/§11.

#### REQ-047 — Spielstart per Schaltfläche _(neu, OF-11)_

- **Priorität:** Muss
- **Beschreibung:** Der Übungsmodus beginnt ausschließlich durch explizites
  Auslösen durch den Nutzer (Schaltfläche „Spiel starten“ bzw. „Neues Spiel“).
- **Akzeptanzkriterien:**
  - AC1: Vor dem Spielstart ist freies Spielen auf der Tastatur möglich (REQ-011), ohne dass Zähler sich ändern.
  - AC2: Der Spielstart setzt Spielzustand und Zähler zurück (Zähler = 0/0) und beginnt die erste Runde: ein Zielton wird vorgegeben (REQ-040).
  - AC3: Während einer offenen Runde ist der Start einer Runde nur durch Tastendruck (Versuch) möglich; zwischen Runden läuft das Spiel automatisch weiter (REQ-044), bis ein neues Spiel gestartet oder der Tonumfang geändert wird.
- **Constraints/Abhängigkeiten:** A-11 (neues Spiel setzt Zustand und Zähler zurück); REQ-032 (Tonumfang-Wechsel → neues Spiel), REQ-050/REQ-056; Gegenstück REQ-064 — der Abbrechen-Knopf beendet das laufende Spiel, ohne die Zähler zurückzusetzen (D3).

#### REQ-064 — Spiel abbrechen per Schaltfläche _(neu, Nutzerwunsch 2026-10-31)_

- **Priorität:** Muss
- **Beschreibung:** Der Nutzer kann ein laufendes Spiel über eine eigene
  Schaltfläche abbrechen und kehrt anschließend ins freie Spiel zurück. Der
  Abbruch ist kein Spiel(neu)start: Zähler werden nicht zurückgesetzt, es
  beginnt keine neue Runde.
- **Akzeptanzkriterien:**
  - AC1: Die Schaltfläche trägt eine deutsche Beschriftung (z. B. „Spiel abbrechen“; endgültige Formulierung gemäß Nutzerentscheid D1) und steht im Steuerungsbereich neben dem Start-Button.
  - AC2: Die Schaltfläche ist dauerhaft gerendert, aber im freien Spiel ohne ausstehenden Start deaktiviert; während einer offenen Runde (Versuch/Retry) oder bei ausstehendem Start (`startPending`, REQ-047) ist sie aktiviert — ohne Layout-Shift und mit zugänglichem Disabled-Zustand (D2).
  - AC3: Betätigen im aktivierten Zustand beendet das Spiel und führt ins freie Spiel zurück; es startet **keine** automatische neue Runde (bewusster Unterschied zum automatischen Weiterlauf zwischen Runden, REQ-047 AC3/REQ-044).
  - AC4: Eine laufende Wiedergabe stoppt beim Abbrechen sofort (D5).
  - AC5: Die Zähler bleiben unverändert: „insgesamt“ behält die abgebrochene Runde, „richtig erkannt“ bleibt wie bewertet (D3; REQ-050, REQ-051, REQ-056) — Abbrechen ist kein Zähler-Reset.
  - AC6: Nach dem Abbrechen ist das Runden-/Versuchs-Feedback nicht mehr sichtbar (gelöscht durch die Rückkehr ins freie Spiel).
  - AC7: Es erscheint kein Bestätigungsdialog; der Abbruch erfolgt direkt (D3).
  - AC8: Wird während der Vorbereitung oder eines ausstehenden Starts abgebrochen, kehrt die App ins freie Spiel zurück; es startet danach kein verzögerter Spielstart (D4, D6).
- **Constraints/Abhängigkeiten:** Gegenstück zu REQ-047 (Spielstart): Abbrechen setzt anders als der (Neu-)Start keine Zähler zurück (D3). Die laufende Wiedergabe wird über die bestehende Stop-/Ablöse-Mechanik sofort beendet (D5, vgl. REQ-022); das anschließende Verhalten im freien Spiel folgt REQ-065.

### 5.6 Feature F — Zähler und Statistik

#### REQ-050 — Zähler „insgesamt vorgegebene Töne“ _(präzisiert, OF-6)_

- **Priorität:** Muss
- **Beschreibung:** Es wird mitgezählt, wie viele Töne insgesamt vorgegeben
  wurden — Runden-basiert: jeder vorgegebene Zielton zählt genau einmal.
- **Akzeptanzkriterien:**
  - AC1: Jeder neue Zielton (Rundenbeginn) erhöht „insgesamt“ genau um 1; Fehlversuche innerhalb einer Runde erhöhen den Zähler **nicht** (OF-6, A-5).
  - AC2: Der Zähler startet bei 0 zu Beginn jeder Sitzung und bei jedem Spiel(neu)start (REQ-047, A-11); er wird nicht dauerhaft gespeichert (REQ-056).
- **Constraints/Abhängigkeiten:** REQ-043, REQ-047, REQ-056.

#### REQ-051 — Zähler „richtig erkannte Töne“ _(präzisiert, OF-6)_

- **Priorität:** Muss
- **Beschreibung:** Es wird mitgezählt, wie viele Töne richtig erkannt wurden —
  eine Runde gilt als richtig erkannt, wenn ihr **erster** Tastendruck korrekt
  war.
- **Akzeptanzkriterien:**
  - AC1: Nur Runden, deren erster Tastendruck dem Zielton entspricht (REQ-043, AC1), erhöhen diesen Zähler.
  - AC2: Der Wert kann „insgesamt“ nie übersteigen.
- **Constraints/Abhängigkeiten:** REQ-050, REQ-043, A-10.

#### REQ-052 — Anzeige der Zähler

- **Priorität:** Muss
- **Beschreibung:** Beide Zähler (richtig erkannt / insgesamt vorgegeben) sind
  während des Spielens sichtbar.
- **Akzeptanzkriterien:**
  - AC1: Beide Werte sind ohne Scrollen/Umstellen im Spielbildschirm ablesbar.
  - AC2: Werte aktualisieren sich unmittelbar nach Bewertung einer Runde.
- **Constraints/Abhängigkeiten:** —

#### REQ-053 — Anzeige der Trefferquote

- **Priorität:** Kann
- **Beschreibung:** Zusätzlich zur absoluten Zählung wird die Trefferquote in
  Prozent angezeigt.
- **Akzeptanzkriterien:**
  - AC1: Quote = richtig / insgesamt, gerundet auf ganze Prozent.
  - AC2: Bei 0 vorgegebenen Tönen wird kein irreführender Wert (z. B. „0 %“ vs. „—“) angezeigt, sondern ein definiertes Neutral-Element.
- **Constraints/Abhängigkeiten:** REQ-050, REQ-051.

#### ~~REQ-054~~ — Reset der Zähler — **entfallen**

#### ~~REQ-055~~ — Dauerhaftes Speichern der Zähler — **entfallen**

- Auf Nutzerentscheidung (OF-7, Review Runde 1): kein Reset-Button, keine
  Persistierung. IDs nicht wiederverwendet; Nachfolgeanforderung REQ-056.

#### REQ-056 — Sitzungsbezogener Zustand: keine Persistierung, kein Reset _(neu, OF-7)_

- **Priorität:** Muss
- **Beschreibung:** Zähler, Spielzustand und Einstellungen sind sitzungsbasiert:
  Diese Daten werden nicht dauerhaft gespeichert, und es gibt keinen
  Reset-Button für die Zähler. **Statistik-Daten sind ausdrücklich
  ausgenommen** und werden dauerhaft im Browser gespeichert (REQ-069).
- **Akzeptanzkriterien:**
  - AC1: Nach Schließen und erneutem Öffnen der App zeigen beide Zähler 0, und der Tonumfang ist auf den Standardwert (REQ-035), der Halbtöne-Einbezug auf den Standardzustand (eingeschaltet, REQ-066) sowie der Referenzton auf „Kein Referenzton" (REQ-071) eingestellt.
  - AC2: Die App bietet keine Funktion zum Zurücksetzen der Zähler; ein Nullstand entsteht nur durch Sitzungsneubeginn oder Spiel(neu)start (REQ-047, REQ-032 AC2, A-11). Der Abbrechen-Knopf (REQ-064) ist kein Zähler-Reset: Er beendet das laufende Spiel, ohne die Zähler zu verändern (D3).
  - AC3: Es gibt keine Einstellmöglichkeit zur Deaktivierung dieses Verhaltens (keine Persistierungs-Option).
- **Constraints/Abhängigkeiten:** A-6 (bestätigt, OF-7; für Statistik-Daten teilweise überholt — Nutzerwunsch 2026-11-01, §3.5); REQ-035, REQ-047, REQ-050, REQ-069.

#### REQ-067 — Statistik-Ansicht mit Zugang aus der Hauptansicht _(neu, Nutzerwunsch 2026-11-01)_

- **Priorität:** Muss
- **Beschreibung:** Die App bietet eine eigene **Statistik-Ansicht**, die per
  Knopf aus der Hauptansicht erreichbar ist und über einen Rückkehr-Knopf
  wieder in die Hauptansicht führt (F1: integrierte Ansicht statt
  Browser-Popup). Das Öffnen verändert weder Sitzungszustand noch laufendes
  Spiel oder Zähler; alle Beschriftungen sind deutsch (texts.ts-Konvention,
  REQ-060).
- **Akzeptanzkriterien:**
  - AC1: Ein Knopf in der Hauptansicht öffnet die Statistik-Ansicht; ein Rückkehr-Knopf in der Statistik-Ansicht schließt sie zurück in die Hauptansicht.
  - AC2: Öffnen und Schließen der Statistik-Ansicht verändern keinen Zähler, keinen Spielzustand und keine Einstellungen; eine offene Runde bleibt offen (Wiedergabe-Verhalten in der Statistik-Ansicht ist nicht Gegenstand dieser Anforderung — doc/design.md).
  - AC3: Alle Beschriftungen der Statistik-Ansicht sind deutsch (REQ-060; texts.ts-Konvention).
- **Constraints/Abhängigkeiten:** F1 (§3.5); REQ-060, REQ-061 (responsive Darstellung gilt auch für die Statistik-Ansicht); REQ-068, REQ-069, REQ-070 (Inhalt der Ansicht).

#### REQ-068 — Balkendiagramm des Fortschritts in Wochenansicht _(neu, Nutzerwunsch 2026-11-01; überarbeitet durch Nutzerentscheid G2/G3, §3.6)_

- **Priorität:** Muss
- **Beschreibung:** Die Statistik-Ansicht zeigt den Fortschritt der
  Gehörbildung als Balkendiagramm in **Wochenansicht** (G2): je **Kalenderwoche**
  (ISO-8601, Wochenwechsel montags) zwei Balken — „richtig erkannt“ und
  „insgesamt“ —, aggregiert aus den Tageswerten der letzten 30 Tage (G3;
  Basis der Werte: unveränderte Zählregeln REQ-050/051, A-10). Wochen ohne
  gespeicherte Daten werden nicht angezeigt; die Anzeige erfolgt aufsteigend
  nach Woche mit deutscher Beschriftung (z. B. „KW 44“). Bei leerem Bestand
  erscheint eine verständliche deutsche Meldung statt eines leeren Diagramms
  (F7).
- **Akzeptanzkriterien:**
  - AC1: Für jede Woche mit gespeicherten Daten (innerhalb des 30-Tage-Fensters) werden zwei Balken dargestellt („richtig erkannt“ und „insgesamt“) mit deutschen Beschriftungen (Wochennummer und Zeitraum).
  - AC2: Wochen ohne gespeicherte Daten erscheinen nicht im Diagramm.
  - AC3: Die Anzeige ist aufsteigend nach Kalenderwoche sortiert und umfasst nur die letzten 30 Tage (G3).
  - AC4: Bei leerem Bestand (nie gespeichert, gelöscht oder außerhalb des Fensters) erscheint eine verständliche deutsche Meldung statt eines leeren Diagramms.
- **Constraints/Abhängigkeiten:** F2/F3/F7 (§3.5), G2/G3 (§3.6); REQ-069 (Datenbestand + Fenster), REQ-070 (Löschen → Leeransicht); Tagesbasis und Wochenwechsel beziehen sich auf die lokale Zeitzone des Geräts (ISO-8601).

#### REQ-069 — Persistenz der Statistik-Daten im Browser _(neu, Nutzerwunsch 2026-11-01)_

- **Priorität:** Muss
- **Beschreibung:** Die Statistik-Daten werden dauerhaft im Browser
  gespeichert: pro Kalendertag (lokale Zeitzone) die Werte „insgesamt“ und
  „richtig erkannt“ (F5/F6). Das Schreiben erfolgt unmittelbar nach jeder
  Zähler-Änderung; die Daten überleben ein Neuladen der App. Keine
  Server-Kommunikation, kein Nutzerkonto (NFR-005).
- **Akzeptanzkriterien:**
  - AC1: Nach jeder Zähler-Änderung (Runde beendet) ist der Tageswert im Browser-Speicher aktualisiert; das freie Spiel erzeugt keine Einträge (Zähler ändern sich nur im Spiel). Der gespeicherte Bestand umfasst ausschließlich die Tage der letzten 30 Tage — ältere Tageswerte werden beim Speichern entfernt (G3).
  - AC2: Nach Neuladen der App zeigt die Statistik-Ansicht die zuvor gespeicherten Tageswerte (innerhalb des 30-Tage-Fensters, REQ-068 AC3).
  - AC3: Keine Server-Kommunikation, kein Nutzerkonto; die Daten liegen ausschließlich im Browser (NFR-005).
  - AC4: Tritt ein Speicher- oder Lesefehler auf, läuft das Spiel unverändert weiter; die App zeigt eine verständliche deutsche Meldung (NFR-007); die Meldung erscheint höchstens einmal pro Sitzung.
- **Constraints/Abhängigkeiten:** F5/F6 (§3.5), G4 (§3.6 — Speicherort localStorage bestätigt, IndexedDB verworfen); REQ-050, REQ-051 (Zählregeln unverändert), REQ-056 (Zähler/Spielzustand/Einstellungen bleiben sitzungsbasiert — REQ-069 ist die ausdrückliche Ausnahme; OF-7/A-6 teilweise überholt), NFR-005, NFR-007; technische Ausgestaltung (Fehlerbehandlung, Meldungsfrequenz) in doc/design.md.

#### REQ-070 — Löschen der Statistik-Daten mit Bestätigung _(neu, Nutzerwunsch 2026-11-01)_

- **Priorität:** Muss
- **Beschreibung:** Die Statistik-Ansicht bietet einen Knopf zum Löschen der
  Statistik-Daten (F4). Nach Bestätigung werden alle Statistik-Daten
  dauerhaft entfernt und die Ansicht zeigt die Leeransicht; Session-Zähler,
  laufendes Spiel und Einstellungen bleiben unberührt (Abgrenzung zu
  REQ-056).
- **Akzeptanzkriterien:**
  - AC1: Der Knopf trägt eine deutsche Beschriftung (z. B. „Statistik-Daten löschen“; endgültige Formulierung gemäß texts.ts-Konvention); die Aktion erfordert eine Bestätigung (Inline-Bestätigung oder Dialog — doc/design.md); ein Abbruch der Bestätigung löscht nichts.
  - AC2: Nach Bestätigung ist der Browser-Speicher der Statistik-Daten dauerhaft geleert; auch nach Neuladen der App bleibt der Bestand leer.
  - AC3: Die Statistik-Ansicht zeigt danach die Leeransicht (REQ-068 AC4).
  - AC4: Session-Zähler, Spielzustand und Einstellungen werden durch das Löschen nicht verändert (Abgrenzung zu REQ-056).
- **Constraints/Abhängigkeiten:** F4 (§3.5); REQ-068 (Leeransicht), REQ-069 (Speicherort); bewusster Gegensatz zum Abbrechen-Knopf ohne Bestätigung (REQ-064 AC7, D3) — Löschen ist eine zerstörerische Aktion.

### 5.7 Feature G — Benutzeroberfläche und Sprache

#### REQ-060 — Sprache der Benutzeroberfläche

- **Priorität:** Muss
- **Beschreibung:** Die Benutzeroberfläche ist auf Deutsch (bestätigt, OF-8).
- **Akzeptanzkriterien:**
  - AC1: Alle Beschriftungen, Meldungen und Einstellungsdialoge sind auf Deutsch.
  - AC2: Notennamen folgen der deutschsprachigen Konvention mit H (Annahme A-3, Verifikation §9).
- **Constraints/Abhängigkeiten:** A-1, A-3.

#### REQ-061 — Responsive Darstellung

- **Priorität:** Muss
- **Beschreibung:** Die Benutzeroberfläche ist auf Desktop- und
  Mobilgerät-Bildschirmgrößen übersichtlich und voll bedienbar.
- **Akzeptanzkriterien:**
  - AC1: Tastatur, Zähler und Einstellungen sind bei typischen Smartphone- (z. B. 360 px Breite) und Desktop-Breiten vollständig erreichbar.
  - AC2: Bei sehr großem Tonumfang wird die Tastatur horizontal scrollbar dargestellt (bestätigt, OF-10); jede Taste bleibt dabei erkennbar und bedienbar.
  - AC3: Die Nutzung auf dem Smartphone ist im Hoch- und Querformat (Landscape) möglich (bestätigt, OF-10).
- **Constraints/Abhängigkeiten:** NFR-004.

#### REQ-062 — Tastenbeschriftung mit Notennamen _(angehoben auf Soll, OF-12)_

- **Priorität:** Soll _(heraufgestuft von Kann — „wenn möglich“)_
- **Beschreibung:** Die Tasten sind standardmäßig mit ihrem Notennamen
  beschriftet (deutsche Namen gemäß A-3).
- **Akzeptanzkriterien:**
  - AC1: Standardmäßig ist auf jeder Taste ihr Notenname sichtbar.
  - AC2: Die Beschriftung widerspricht nicht REQ-040: Der Zielton wird nicht hervorgehoben; alle Tasten sind gleichmäßig beschriftet.
- **Constraints/Abhängigkeiten:** A-3 (deutsche Namen als Annahme, §9); Umschaltmöglichkeit siehe REQ-063.

#### REQ-063 — Ein-/Ausblendbare Tastenbeschriftung _(neu, OF-12)_

- **Priorität:** Kann _(„falls aufwendig“ — optional)_
- **Beschreibung:** Die Tastenbeschriftung kann ein- und ausgeblendet werden.
- **Akzeptanzkriterien:**
  - AC1: Umschaltmöglichkeit für die Beschriftung ist vorhanden.
  - AC2: Der Zustand der Beschriftung wird nicht dauerhaft gespeichert (REQ-056).
- **Constraints/Abhängigkeiten:** REQ-062, REQ-056. Das Steuerelement-Muster (Checkbox + Text, Re-Sync je Render, nicht persistiert) wird vom Halbtöne-Umschalter (REQ-066) wiederverwendet.

---

## 6. Nicht-funktionale Anforderungen

| ID      | Priorität                             | Anforderung                                                                                                                                                           | Akzeptanzkriterien (messbar)                                                                                                                                                                                                       | Status       |
| ------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| NFR-001 | Muss                                  | **Unterstützte Plattformen/Browser:** aktuelle Versionen von Chrome, Edge, Firefox, Safari (Desktop) sowie Chrome (Android) und Safari (iOS/iPadOS).                  | Funktionsfähigkeit gemäß REQ-001–REQ-052 auf den genannten Plattformen (A-7; bestätigt OF-9).                                                                                                                                      | ✅ Bestätigt |
| NFR-002 | Soll                                  | **Reaktionszeit der Wiedergabe:** Die Wiedergabe beginnt nach Tastendruck ohne merkliche Verzögerung.                                                                 | Wiedergabebeginn ≤ 200 ms nach Tastendruck auf einem durchschnittlichen Endgerät (bestätigt OF-9).                                                                                                                                 | ✅ Bestätigt |
| NFR-003 | Kann _(herabgestuft von Soll — OF-3)_ | **Offline-Fähigkeit:** Nach Installation bzw. erstem Laden ist die App ohne Internetverbindung nutzbar (inkl. aller MP3-Tondaten).                                    | Alle Muss-Funktionen funktionieren im Flugmodus nach einmaligem Laden.                                                                                                                                                             | ⬇️ Optional  |
| NFR-004 | Muss                                  | **Touch-Ergonomie:** Tasten sind auf Touch-Geräten ohne häufige Fehlbedienungen benachbarter Tasten bedienbar.                                                        | Bedienbarkeit auf Smartphone mit Standard-Display (Hoch- und Querformat, OF-10) durch Nutzungstest verifiziert; Tastatur bei großem Tonumfang horizontal scrollbar (REQ-061 AC2).                                                  | ✅ Bestätigt |
| NFR-005 | Soll                                  | **Autarkie zur Laufzeit:** Betrieb ohne Serverkommunikation, ohne Anmeldung, ohne Übertragung personenbezogener Daten.                                                | Netzwerkmonitoring während der Nutzung zeigt keine zwingenden Serveraufrufe nach dem Laden (bestätigt OF-3); bewusste Ausnahme: die optionale Soundfont-Klangquelle lädt Tondaten zur Laufzeit (REQ-072, Nutzerwunsch 2026-11-29). | ✅ Bestätigt |
| NFR-006 | Soll                                  | **Erweiterbarkeit der Tondaten:** Neue oder zusätzliche MP3-Tondaten können im assets-Verzeichnis ergänzt werden, ohne die Anwendungslogik anzupassen.                | Hinzufügen einer MP3-Datei nach der dokumentierten Konvention (REQ-021) und Neubau des Bundles macht den Ton verfügbar.                                                                                                            | —            |
| NFR-007 | Muss                                  | **Verständlichkeit:** Fehler- und Hinweismeldungen (z. B. ungültiger Tonumfang, fehlende MP3-Datei) sind in verständlichem Deutsch formuliert und nennen die Ursache. | Jede unter REQ-031/REQ-020 genannte Fehlsituation zeigt eine aussagekräftige Meldung.                                                                                                                                              | —            |

---

## 7. Priorisierung (MVP-Abgrenzung)

**MVP = alle „Muss“-Anforderungen:**
Browser-Nutzung (REQ-001), Klaviertastatur mit Halten/Loslassen im freien
Spiel (REQ-010–REQ-013, REQ-065), MP3-Wiedergabe
aus dem Bundle (REQ-020, REQ-021), Tonumfang-Einstellung mit Validierung,
Standardwert, Halbtöne-Umschalter und Zufallsbereich (REQ-030–REQ-033,
REQ-035, REQ-066), Referenzton-Einstellung (REQ-071), Spielablauf mit
Button-Start, Retry-bis-richtig, Tastenton-Priorität mit Zielton-Wiederholung
beim Loslassen, Bewertung, neue Runde, Abbrechen-Knopf
(REQ-040–REQ-045, REQ-047, REQ-064), sitzungsbasierte Zähler mit Anzeige ohne
Persistierung/Reset (REQ-050–REQ-052, REQ-056), Statistik-Ansicht mit
Balkendiagramm, Browser-Persistenz der Statistik-Daten und Löschen-Knopf mit
Bestätigung (REQ-067–REQ-070), deutsche responsive UI
(REQ-060, REQ-061), Browser-/Touch-Grundlagen (NFR-001, NFR-004, NFR-007).

**Soll (nach MVP vorgesehen):** REQ-002 (installierbare PWA), REQ-022,
REQ-062 (Beschriftung default sichtbar), REQ-072 (Klangquelle: Soundfont),
NFR-002, NFR-005, NFR-006.

**Kann (optional):** REQ-053 (Trefferquote), REQ-063 (Beschriftung umschaltbar),
NFR-003 (Offline-Fähigkeit).

**Entfallen (Review Runde 1):** REQ-034, REQ-046, REQ-054, REQ-055.

---

## 8. Konsistenz-Review (Stand 2026-11-01, nach Review-Runde 1 + Architektur-Review + Nutzerentscheidungen v0.4–v0.7)

- [x] Jede Anforderung ist einzeln testbar (ACs objektiv prüfbar formuliert).
- [x] Keine Überlappung: Versuch/Bewertung (REQ-041/043) getrennt von Zählung (REQ-050/051), Anzeige (REQ-052) und Sitzungsverhalten (REQ-056).
- [x] Zählregeln widerspruchsfrei: „insgesamt“ = Runden (Fehlversuche zählen nicht), „richtig erkannt“ = erster Tastendruck korrekt (A-10, OF-6) — konsistent über REQ-041/043/045/050/051.
- [x] Randfälle abgedeckt: 1-Ton-Umfang (REQ-031), fehlende MP3-Datei (REQ-020), laufende Wiedergabe (REQ-022), 0 Runden (REQ-053), Tonumfang-Wechsel während Runde (REQ-032/A-11), Spielstart (REQ-047).
- [x] Früher Zielkonflikt REQ-040 vs. REQ-062 aufgelöst: Beschriftung standardmäßig sichtbar, Zielton wird nicht hervorgehoben (REQ-040 AC2 präzisiert).
- [x] 4 Anforderungen entfallen (REQ-034, REQ-046, REQ-054, REQ-055) — IDs nicht wiederverwendet, Entfall in §11 dokumentiert.
- [x] Referenz-Integrität: REQ-033 ist in v0.3 in §5.4 definiert (in v0.2 versehentlich fehlend, Architektur-Review OF-A-1); alle Referenzen (REQ-040 AC3, §7, §10) sind aufgelöst.
- [x] Vorzeichen-Konsistenz: REQ-030 AC2 an die Kreuz-Namen-Konvention (REQ-021/A-3) angeglichen; Klärung in A-3 dokumentiert (Architektur-Anmerkung AA-1).
- [x] OF-R2-2 geschlossen: Standard-Tonumfang F3–F4 vom Nutzer bestätigt (A-12 → bestätigt, REQ-035 bestätigt).
- [x] Abbrechen vs. Zählregeln: REQ-064 ist kein Zähler-Reset (D3) — „insgesamt“ behält die abgebrochene Runde, „richtig erkannt“ bleibt unverändert; konsistent mit REQ-050/051/056 und klar abgegrenzt vom Spiel(neu)start (REQ-047, A-11).
- [x] Halten/Loslassen vs. Monophonie: REQ-065 wahrt die Ein-Ton-Regel (REQ-022 AC3, D7) — Ablöse beim Druck, Stop beim Lösen des letzten Kontakts (D8); Verhalten in offener Runde unverändert (REQ-042, D9); Polyphonie explizit nicht im Scope (§2).
- [x] Halbtöne-Abwahl vs. Pool-Regeln: REQ-066 engt den Vorrat (REQ-033/REQ-040) zentral ein; REQ-044 AC2 (Folgeton ≠ Zielton) und der Mindest-Vorrat (Start-Schutz) bleiben innerhalb des weißen Vorrats gültig; Deaktiviert (REQ-066) vs. Nicht verfügbar (REQ-020 AC2) klar abgegrenzt.
- [x] Referenzton vs. Tastenton-Priorität: REQ-071 (H1) lässt gedrückte Tasten unverändert (REQ-041/042, REQ-011/065) — der Referenzton geht nur der Zielton-Vorgabe voraus (Rundenstart, Loslassen-Wiederholung); Referenzton = Zielton ist zulässig (derselbe Ton zweimal in einer Sequenz, REQ-022); der Vorrats-Verlust fällt auf „Kein Referenzton" zurück (H3), ohne Zähler/Spielzustand zu berühren (AC4).
- [x] Soundfont-Klangquelle vs. Autarkie (Nutzerwunsch 2026-11-29): REQ-072 ist die bewusste, optionale Ausnahme von NFR-005 — der Standard bleibt die gebündelte Quelle (REQ-020/021, offline-fähig); die Soundfont lädt nur bei aktiver Wahl Laufzeit-Daten, Vorrat und Meldungen laufen über die unveränderte REQ-020-Maschinerie (Fehlermarken quellenbezogen, Rehabilitation beim Quellwechsel, REQ-072 AC3); eine ausgefallene Quelle meldet die Ursache einmal je Quellwechsel (AC4) statt je Ton.
- [x] Statistik-Ansicht ↔ Datenbestand: REQ-068 zeigt genau die Tageswerte, die REQ-069 speichert (je Kalendertag „richtig erkannt“ und „insgesamt“); Tage ohne Daten erscheinen nicht (REQ-068 AC2), Leeransicht bei leerem Bestand (REQ-068 AC4, REQ-070 AC3).
- [x] Wochenansicht vs. Persistenz-Fenster: REQ-068 (Wochenaggregation + 30-Tage-Anzeige) und REQ-069 AC1 (Pruning beim Speichern) nutzen dasselbe Fenster — die Anzeige ist stets fensterkonform; der Speicherbestand spätestens beim nächsten Speichern (G2/G3). Wochen ohne gespeicherte Daten erscheinen nicht (REQ-068 AC2).
- [x] Statistik-Persistenz vs. Sitzungsregel: REQ-069 ist die ausdrückliche Ausnahme von REQ-056 — Zähler/Spielzustand/Einstellungen bleiben sitzungsbasiert (OF-7/A-6 teilweise überholt, §3.5); Speicherung ausschließlich im Browser, keine Server-Kommunikation, kein Konto (NFR-005, F5).
- [x] Löschen ↔ Leeransicht: REQ-070 leert den Statistik-Bestand dauerhaft (auch über Neuladen) und führt zur Leeransicht (REQ-068 AC4); Session-Zähler, Spielzustand und Einstellungen bleiben unberührt (Abgrenzung zu REQ-056); Bestätigung als Schutz der zerstörerischen Aktion (F4, bewusster Gegensatz zu REQ-064 AC7/D3).
- [ ] **Offen (nicht blockierend):** 2 Verifikationspunkte in §9 (OF-R2-1: MP3-Benennung anhand der tatsächlichen Dateien; OF-R3-1: offene Statistik-Fragen F1/F2/F3/F5).

---

## 9. Verbleibende offene Punkte (nicht blockierend)

| ID      | Punkt                                                                                                                                                                                                                                                                                                                                                                           | Betrifft                  | Blockierend? |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------ |
| OF-R2-1 | **MP3-Benennung & deutsche Notennamen verifizieren:** Konvention `<deutscher Notenname><Oktave>.mp3` (z. B. `F3.mp3`, `Fis3.mp3`, `H4.mp3`; Schwarztasten ausschließlich Kreuz-Namen Cis/Dis/Fis/Gis/Ais, siehe A-3) wird bestätigt, sobald die tatsächlichen Dateien im assets-Verzeichnis vorliegen. Weichen sie ab, sind REQ-021 sowie A-2/A-3 anzupassen.                   | REQ-021, A-2, A-3         | Nein         |
| OF-R3-1 | **Offene Statistik-Fragen (F1/F2/F3/F5) bestätigen:** als Defaults gesetzt und nicht blockierend — F1 integrierte Statistik-Ansicht statt echtem Browser-Popup, F2 zwei Balken je Kalendertag statt Trefferquote/Wochenansicht, F3 keine Zeitraum-Begrenzung, F5 localStorage statt IndexedDB (Details §3.5). Weicht der Nutzer ab, sind REQ-067–REQ-070 sowie §3.5 anzupassen. | REQ-067, REQ-068, REQ-069 | Nein         |

---

## 10. Traceability — Ursprung der Anforderungen

| Feature-Wunsch (Originalnachricht) / Review-Entscheidung                                                                                                                                                                                                                                                                                                                                                            | Anforderungen                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| „im Browser … als downloadbare Web-App“                                                                                                                                                                                                                                                                                                                                                                             | REQ-001, REQ-002 (Soll), NFR-003 (Kann), NFR-005                                                                                                                                                                         |
| „Klaviertastatur angezeigt … beim Drücken … mp3-Datei abspielt“                                                                                                                                                                                                                                                                                                                                                     | REQ-010, REQ-011, REQ-020, REQ-021, REQ-022                                                                                                                                                                              |
| „zur Gehörbildung verwendet“                                                                                                                                                                                                                                                                                                                                                                                        | Feature E gesamt (REQ-040–REQ-045, REQ-047)                                                                                                                                                                              |
| „Einstellmöglichkeit … Tonumfang … Größe der Tastatur geändert“                                                                                                                                                                                                                                                                                                                                                     | REQ-012, REQ-030, REQ-031, REQ-032, REQ-035                                                                                                                                                                              |
| „zufällig ein Ton abgespielt … durch Drücken bestätigt … beide abgespielt … wenn gleich, anderer Ton … von vorne“                                                                                                                                                                                                                                                                                                   | REQ-033, REQ-040, REQ-041, REQ-042, REQ-043, REQ-044, REQ-045                                                                                                                                                            |
| „mitgezählt … richtig erkannt … insgesamt vorgegeben“                                                                                                                                                                                                                                                                                                                                                               | REQ-050, REQ-051, REQ-052, REQ-053, REQ-056                                                                                                                                                                              |
| Nutzerentscheid 2026-10-31: Tastatur hat immer Vorrang — Drücken unterbricht den Zielton und spielt nur den Tastenton; Loslassen spielt den Zielton erneut                                                                                                                                                                                                                                                          | REQ-042 (überarbeitet), REQ-011 (AC2), REQ-022 (AC3/Constraints), REQ-041 (AC1); A-4/OF-5 überholt                                                                                                                       |
| Review Runde 1: Spielstart per Button; Tonumfang-Wechsel → neues Spiel                                                                                                                                                                                                                                                                                                                                              | REQ-047, REQ-032 (AC2), A-11                                                                                                                                                                                             |
| Review Runde 1: nur visuelles Feedback, kein Replay                                                                                                                                                                                                                                                                                                                                                                 | REQ-043 (AC3); REQ-046 entfallen                                                                                                                                                                                         |
| Review Runde 1: Tastenbeschriftung                                                                                                                                                                                                                                                                                                                                                                                  | REQ-062, REQ-063                                                                                                                                                                                                         |
| Review Runde 1: Session-only, kein Reset                                                                                                                                                                                                                                                                                                                                                                            | REQ-056; REQ-034/054/055 entfallen                                                                                                                                                                                       |
| (Implizit, bestätigt)                                                                                                                                                                                                                                                                                                                                                                                               | REQ-060/REQ-061 (UI/Sprache), NFR-001/002/004/006/007                                                                                                                                                                    |
| Nutzerwunsch 2026-10-31 (wörtlich): „Es soll auch einen Knopf geben, mit dem man das Spiel abbrechen kann. Wenn kein Spiel läuft, so soll das Piano-Keyboard sich so verhalten wie ein normales Keyboard, d.h. so lange eine Taste gedrückt wird, soll der Ton abgespielt werden. Wird die Taste nicht weiter gedrückt, so soll der Ton verstummen.“                                                                | REQ-064 (Abbrechen-Knopf), REQ-065 (Halten/Loslassen im freien Spiel); REQ-011 (AC4), REQ-022 (Constraints), REQ-042 (AC4/Constraints) aktualisiert; Entscheidungen D1–D10 (§3.3)                                        |
| Nutzerwunsch 2026-10-31 (wörtlich): „Beim Ton-umfang soll nicht nur die unterste und oberste Note angegeben werden können (was jetzt auch schon möglich ist und sehr gut funktioniert) sondern auch die Möglichkeit bestehen, zu entscheiden, ob Halbe Noten (die schwarzen tasten) auch mit angespielt werden. Wenn man die halben Töne abwählt, so sollen die Tasten dargestellt werden, aber deaktieviert sein.“ | REQ-066 (Halbtöne einbeziehen/abwählen); REQ-033 (AC2), REQ-040 (AC3), REQ-020 (AC2-Abgrenzung), REQ-056 (AC1) aktualisiert; Entscheidungen E1–E8 (§3.4)                                                                 |
| Nutzerwunsch 2026-11-01 (wörtlich): „Die App funktioniert soweit gut. Ich würde aber gerne eine statistic-funktion haben, vielleicht in einem eigenen Fentster, der mit hilfe von Balken-Diagramm den Fortschritt der Gehörbildung aufzeigt Diese Statistik-Seite soll auch einen Knopf haben, mit der die Statistik-Daten gelöscht werden können . Die Statistik-Daten sollen im Browser gespeichert werden.“      | REQ-067 (Statistik-Ansicht), REQ-068 (Balkendiagramm), REQ-069 (Browser-Persistenz der Statistik-Daten), REQ-070 (Löschen mit Bestätigung); REQ-056 präzisiert, OF-7/A-6 teilweise überholt; Entscheidungen F1–F8 (§3.5) |
| Nutzerwunsch 2026-11-28 (wörtlich): „Es gibt eine Einstellung für den Tonumfang. Es soll eine Einstellung für einen Referenzton möglich sein, der aus dem diesem Tonumfang auswählbar ist. Dieser Referenzton wird immer vor jedem Ton angespielt.“ (mit Nutzer geklärt, §3.7: nur vor dem Zielton; Standard „Kein Referenzton"; Rückfall bei Spielbarkeitsverlust)                                                 | REQ-071 (Referenzton); REQ-040 (AC1), REQ-042 (AC2/AC4), REQ-056 (AC1) aktualisiert; Entscheidungen H1–H5 (§3.7)                                                                                                         |
| Nutzerwunsch 2026-11-29 (sinngemäß): „Bitte füge auch die Möglichkeit ein, Soundfont (wie z. B. von `https://gleitz.github.io/midi-js-soundfonts/MusyngKite/`) zu verwenden."                                                                                                                                                                                                                                       | REQ-072 (Klangquelle: Soundfont-Instrumente); NFR-005 (Ausnahme, Konsistenz-Check §8); REQ-056 (Sitzungsregel übernommen)                                                                                                |

**Verweise auf Nachbar-Dokumente:** `doc/architecture.md` (v1.0) existiert und
basiert auf dieser Requirements-Fassung; die dortigen Bereinigungspunkte OF-A-1
(REQ-033) und AA-1 (Vorzeichen-Konsistenz) sind mit v0.3 umgesetzt.
`doc/design.md` (v0.9) existiert und ist auf Basis dieser Fassung entstanden;
beide Dokumente sind mit dieser Fassung in Sync zu halten.

---

## 11. Änderungshistorie

| Version | Datum      | Änderung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0.1     | 2026-10-31 | Erstfassung (Entwurf) aus Feature-Wunsch; 12 offene Fragen zur Review                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 0.2     | 2026-10-31 | **Nutzer-Review Runde 1 eingearbeitet (OF-1…OF-12 entschieden):** Notation bestätigt (wissenschaftliche Pitch-Notation, Beispiel F3–F4); MP3s im assets-Bundle ohne Upload, Benennungskonvention `Notenname<Oktave>.mp3` (A-2); REQ-002 Muss→Soll (PWA), NFR-003 Soll→Kann (Offline); Feedback nur visuell, REQ-046 entfallen; Vergleichswiedergabe nacheinander Zielton→Tastenton (A-4); REQ-041/043/045/050/051 überarbeitet (Retry bis richtig, Runden-Zählung, erste-Druck-Regel A-10); REQ-034/054/055 entfallen (Session-only, kein Reset), REQ-056 neu; REQ-047 neu (Spielstart per Button), REQ-032 AC2 (Tonumfang-Wechsel → neues Spiel, A-11); REQ-035 neu (Standard-Tonumfang F3–F4, A-12); REQ-062 Kann→Soll (Beschriftung default sichtbar), REQ-063 neu (umschaltbar, Kann); REQ-061/NFR-004 ergänzt (Scrollen, Landscape); NFR-001/002 bestätigt (200 ms); OF-8 (nur Deutsch) bestätigt; §9 auf 2 nicht blockierende Punkte reduziert                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 0.3     | 2026-10-31 | **Restpunkte aus Architektur-Review + Nutzerbestätigung:** REQ-033 „Tonumfang bestimmt Zufallsbereich des Spiels" nachgetragen (in v0.2 versehentlich nicht definiert; Referenzen REQ-040 AC3, §7, §10 aufgelöst — Architektur-Review OF-A-1); Vorzeichen-Konsistenz geklärt: Dateibenennung nutzt ausschließlich Kreuz-Namen (Cis/Dis/Fis/Gis/Ais), B-Vorzeichennamen werden enharmonisch über die Kreuz-Namen abgebildet (REQ-030 AC2 angeglichen, klärender Satz in A-3 — Architektur-Anmerkung AA-1); OF-R2-2 geschlossen: Standard-Tonumfang F3–F4 vom Nutzer bestätigt (A-12 → bestätigt, REQ-035 bestätigt); §9 auf OF-R2-1 reduziert; Verweis auf existierende `doc/architecture.md` v0.2 korrigiert. Keine Änderung an bestehendem Verhalten; REQ-033 ist die formale Definition des bereits implizit geforderten Verhaltens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 0.4     | 2026-10-31 | **Nutzerentscheid 2026-10-31 — Tastenton-Priorität (behebt die wahrgenommene „ein Ton"-Einschränkung):** REQ-042 überarbeitet (Titel „Tastenton-Priorität beim Drücken, Zielton beim Loslassen"): beim Drücken während einer offenen Runde ertönt ausschließlich der Tastenton, sofort und mit Ablöse (AC1); beim Loslassen ertönt der aktuelle Zielton erneut, nach korrektem Druck der neue (AC2); Bewertung/Zählung bleibt vollständig beim Drücken (AC3); freies Spiel unverändert — Loslassen spielt nichts (AC4); Mehrfachkontakte und nicht verfügbare Tasten geregelt (AC5); akzeptierter Randfall „schnelles Loslassen vs. Dekodier-Puffer" dokumentiert. A-4 und OF-5 als überholt markiert (Zeilen erhalten, Ersatz vermerkt); REQ-011 AC2, REQ-022 (AC3/Constraints) und REQ-041 AC1 an das neue Modell angeglichen; §10 Traceability ergänzt. Die Bewertung/Erstversuch-Regel A-10 und die Zählregeln sind unverändert.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 0.5     | 2026-10-31 | **Nutzerwunsch 2026-10-31 — Abbrechen-Knopf + Halten/Loslassen im freien Spiel (Entscheidungen D1–D10, §3.3):** REQ-064 neu („Spiel abbrechen per Schaltfläche“, Muss): deutsche Beschriftung neben dem Start-Button (D1), dauerhaft gerendert — im freien Spiel deaktiviert, bei offener Runde aktiviert, ohne Layout-Shift, zugänglicher Disabled-Zustand (D2, AC2); Abbruch endet im freien Spiel **ohne** automatische neue Runde (AC3, Abgrenzung zu REQ-047 AC3/REQ-044); laufende Wiedergabe stoppt sofort (D5, AC4); Zähler unverändert — Abbrechen ist kein Zähler-Reset (D3, AC5; REQ-050/051/056); Feedback gelöscht (AC6); kein Bestätigungsdialog (AC7); ausstehender Start (startPending) wird mit abgebrochen, Vorbereitung → freies Spiel (D4/D6, AC8). REQ-065 neu („Halten und Loslassen im freien Spiel (normales Keyboard-Verhalten)“, Muss, Feature B): Ton klingt über die volle Haltedauer (AC1); Lösen des letzten gehaltenen Kontakts stoppt den Ton sofort (AC2); Druck + sofortiges Lösen erzeugt keinen nachstartenden Ton (D8, AC3); Monophonie bleibt — Ablöse beim Druck, Stop beim letzten Lösen (D7, AC4; REQ-022 AC3); offene Runde unverändert (D9, AC5; REQ-042). Angeglichen: REQ-011 (AC4), REQ-022 (Constraints — Ablöse wirkt im freien Spiel in beide Richtungen), REQ-042 (AC4/Constraints — Loslassen im freien Spiel stoppt statt „spielt nichts“), REQ-047 (Constraints — Abbrechen-Gegenstück), REQ-056 (AC2 — Abbrechen ≠ Zähler-Reset). §2 Scope erweitert (Abbrechen im Scope; Polyphonie explizit nicht im Scope); §4 Begriffe „Abbrechen“/„Freies Spiel“ ergänzt; §7 MVP um REQ-064/REQ-065 erweitert; §8 Konsistenz-Checks „Abbrechen vs. Zählregeln“ und „Halten/Loslassen vs. Monophonie“ ergänzt; §10 Nachbar-Dokument-Verweise korrigiert (architecture v0.5, design v0.4 existiert). Erstversuch-Regel A-10, Zählregeln und offener Punkt OF-R2-1 unverändert. **Review-Korrektur (Code-Review 2026-10-31):** D2/REQ-064 AC2 präzisiert — Button auch bei ausstehendem Start (`startPending`) aktiviert (Konsistenz mit D4/D6/AC8); §10 Nachbar-Dokument-Verweise auf architecture v0.6 / design v0.5 aktualisiert.                                                                                                   |
| 0.6     | 2026-10-31 | **Nutzerwunsch 2026-10-31 — Halbtöne-Umschalter (REQ-066, Muss; Entscheidungen E1–E8, §3.4):** REQ-066 neu in Feature D („Halbtöne (schwarze Tasten) einbeziehbar / abwählbar“) mit AC1–AC5: Checkbox nach REQ-063-Muster (Steuerelement + Beschriftung) im Steuerungsbereich neben den Tonumfang-Selects, deutsche Beschriftung gemäß texts.ts-Konvention, Standardzustand eingeschaltet, nicht persistiert (REQ-056) — nach Neuladen wieder eingeschaltet (AC1, E1); Abwahl ⇒ schwarze Tasten nicht spielbar (kein freier Klang, REQ-011 gilt für sie nicht) und nie als Zielton vorgegeben — zentrale Vorrats-Filterung (Tonumfang ∩ verfügbar ∩ Halbtöne-Einbezug) (AC2, E2); abgewählte schwarze Tasten bleiben dargestellt, sind aber deaktiviert — nicht bedienbar, deutlich reduzierte Darstellung, zugänglicher Disabled-Zustand; bewusste Abgrenzung zu „nicht verfügbar“ (REQ-020 AC2) (AC3, E3); Umschalten während eines laufenden Spiels wie REQ-032 AC2/A-11 — Spiel endet, neues Spiel mit dem gefilterten Vorrat beginnt automatisch (Spielzustand/Zähler-Reset über den Spielstart-Übergang), laufende Wiedergabe stoppt, ohne laufendes Spiel nur Anpassung ohne Start (AC4, E4); Start-Schutz bei < 2 spielbaren Tönen (Meldung tooFewPlayableNotes, kein Start), Validierung REQ-031 unverändert (AC5, E5); Priorität Muss/MVP (E6). Angepasst: REQ-033 (AC2 — spielbarer Vorrat, REQ-066 in Constraints), REQ-040 (AC3 — Zielton aus dem spielbaren Vorrat), REQ-020 (AC2 — Abgrenzungssatz zu deaktivierten Schwarztasten), REQ-056 (AC1 — Halbtöne-Einbezug beim Neuladen auf Standard), REQ-063 (Constraints — Muster-Verweis); §2 Scope ergänzt, §4 Begriffe „Halbe Noten“ (Nutzerterminus = schwarze Tasten = Kreuz-Töne Cis/Dis/Fis/Gis/Ais) und „Deaktiviert“ ergänzt, §7 MVP um REQ-066 erweitert, §8 Konsistenz-Check „Halbtöne-Abwahl vs. Pool-Regeln“ ergänzt; §10 Traceability mit wörtlichem Nutzerwunsch ergänzt; §10 Nachbar-Dokument-Verweise korrigiert (architecture v0.7, design v0.6 existiert). REQ-031, REQ-010 und REQ-012 ausdrücklich unverändert (die Tastatur zeigt weiterhin alle Tasten zwischen Unter- und Obergrenze; beide bleiben wahr); offener Punkt OF-R2-1 unverändert.                                             |
| 0.7     | 2026-11-01 | **Nutzerwunsch 2026-11-01 — Statistik-Funktion (REQ-067–REQ-070, Muss; Entscheidungen F1–F8, §3.5):** REQ-067 neu („Statistik-Ansicht mit Zugang aus der Hauptansicht“): per Knopf aus der Hauptansicht, Rückkehr-Knopf zurück (AC1); Öffnen/Schließen verändern keinen Zähler, keinen Spielzustand und keine Einstellungen — eine offene Runde bleibt offen (AC2, F1: integrierte Ansicht statt Browser-Popup); deutsche Beschriftung gemäß texts.ts-Konvention (AC3). REQ-068 neu („Balkendiagramm des Fortschritts“): je Kalendertag (lokale Zeitzone) zwei Balken „richtig erkannt“/„insgesamt“ (AC1, F2 — Zählregeln REQ-050/051 und Erstversuch-Regel A-10 unverändert); Tage ohne Daten erscheinen nicht (AC2); aufsteigende Anzeige ohne Kappung (AC3, F3); Leeransicht mit verständlicher deutscher Meldung bei leerem Bestand (AC4, F7). REQ-069 neu („Persistenz der Statistik-Daten im Browser“): Tageswerte je Kalendertag, Schreiben unmittelbar nach jeder Zähler-Änderung, freies Spiel schreibt nichts (AC1, F6); Daten überleben Neuladen (AC2); ausschließlich Browser, kein Server, kein Konto (AC3, NFR-005; F5 localStorage als Default — offene Nutzerfrage IndexedDB); Speicher-/Lesefehler stören das Spiel nicht, verständliche deutsche Meldung höchstens einmal pro Sitzung (AC4, NFR-007). REQ-070 neu („Löschen der Statistik-Daten mit Bestätigung“): Löschen-Knopf mit deutscher Beschriftung, Bestätigung erforderlich, Abbruch löscht nichts (AC1, F4 — bewusster Gegensatz zu REQ-064 AC7/D3); dauerhaftes Leeren inkl. Neuladen (AC2); Leeransicht danach (AC3); Session-Zähler, Spielzustand und Einstellungen unberührt (AC4). Angepasst: OF-7 (§3.1) und A-6 (§3.2) als teilweise überholt markiert — Zähler/Einstellungen bleiben sitzungsbasiert, Statistik-Daten ausgenommen; REQ-056 präzisiert (gilt für Zähler/Spielzustand/Einstellungen, Statistik-Daten ausgenommen); §1 Zweck, §2 Scope (Statistik im Scope, Nicht-Scope-Zeile korrigiert), §4 Begriff „Statistik-Daten“, §7 MVP, §8 Konsistenz-Checks, §9 neuer Punkt OF-R3-1 (offene Statistik-Fragen F1/F2/F3/F5), §10 Traceability mit wörtlichem Nutzerwunsch und Nachbar-Verweisen (architecture v0.8, design v0.7). Zählregeln und Erstversuch-Regel A-10 unverändert. |
| 0.8     | 2026-11-01 | **Nutzerentscheid 2026-11-01 — offene Statistik-Fragen bestätigt (G1–G4, §3.6; OF-R3-1 geschlossen):** F1 integrierte Statistik-Ansicht bestätigt (G1); F2 → **Wochenansicht** — Balkendiagramm je Kalenderwoche (ISO-8601, „KW 44“), Wochen ohne Daten nicht angezeigt (G2, REQ-068 AC1/AC2 überarbeitet); F3 → **letzte 30 Tage** — Anzeige (REQ-068 AC3) und Speicherbestand (REQ-069 AC1: ältere Tageswerte werden beim Speichern entfernt) auf das Fenster begrenzt (G3); F5 → **localStorage bestätigt**, IndexedDB verworfen (Begründung G4; Austauschbarkeit bleibt, OF-A-7); F4/F6–F8 unverändert. Angepasst: REQ-068 (Beschreibung/AC1–AC4), REQ-069 (AC1/AC2), §2 Scope (Wochenansicht, Fenster), §4 Begriffe (Kalenderwoche, 30-Tage-Fenster), §8 Konsistenz-Check (Wochenansicht vs. Fenster), §10 Traceability (Nutzerentscheid sinngemäß zitiert). Kopf: Version 0.8; Status/Quelle aktualisiert.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 0.9     | 2026-11-28 | **Nutzerwunsch 2026-11-28 — Referenzton (REQ-071, Muss; Entscheidungen H1–H5, §3.7):** REQ-071 neu in Feature D („Referenzton, der dem Zielton vorausgeht“) mit AC1–AC5: Referenzton-Select im Steuerungsbereich neben den Tonumfang-Selects mit Option „Kein Referenzton“ und den Tönen des Tonumfangs, deutsche Beschriftung gemäß texts.ts-Konvention, Standardzustand „Kein Referenzton“, nicht persistiert (REQ-056) — nach Neuladen wieder „Kein Referenzton“ (AC1, H2); aktiver Referenzton ertönt vor jeder Zielton-Vorgabe (Rundenbeginn und Zielton-Wiederholung beim Loslassen, REQ-042 AC2) als eine Sequenz — nie zwei Töne gleichzeitig (REQ-022); gedrückte Tasten bleiben unverändert (Versuche REQ-041/042, freies Spiel REQ-011/065 spielen ausschließlich den Tastenton — H1, AC2); wählbar nur aus dem aktuellen spielbaren Vorrat (Tonumfang ∩ verfügbar ∩ Halbtöne-Einbezug, REQ-066), Optionen außerhalb dargestellt aber deaktiviert (AC3, Muster REQ-066 AC3); Wechsel verändert keinen Zähler, keinen Spielzustand und keine laufende Wiedergabe — Wirkung auf die nächste Zielton-Vorgabe (AC4); Verlust der Spielbarkeit (Bereichswechsel, Halbtöne-Abwahl, Dateifehler REQ-020) ⇒ Rückfall auf „Kein Referenzton“ (AC5, H3). Angepasst: REQ-040 (AC1 — Referenzton voraus), REQ-042 (AC2/AC4), REQ-056 (AC1 — Referenzton-Standard); §1/§2/§4 ergänzt, §7 MVP um REQ-071 erweitert, §8 Konsistenz-Check ergänzt; §10 Traceability mit wörtlichem Nutzerwunsch; Testabdeckung gemäß design.md §12 (H5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 1.0     | 2026-11-29 | **Nutzerwunsch 2026-11-29 — Klangquelle: Soundfont-Instrumente (REQ-072, Soll):** REQ-072 neu in Feature D („Klangquelle: Soundfont-Instrumente wählbar") mit AC1–AC5: Klang-Select im Steuerungsbereich (nach dem Referenzton-Select) mit Option „Eigene Töne" (Standard, gebündelte Töne REQ-020/021 unverändert) und kuratierter Liste deutscher Instrumenten-Bezeichnungen (MIDI.js-Soundfonts, Collection MusyngKite des CDN gleitz/midi-js-soundfonts), Standard „Eigene Töne", nicht persistiert (REQ-056) (AC1); Wechsel endet eine offene Runde (Muster REQ-032 AC2/DD-6), stoppt die Wiedergabe (DD-10) und startet nach der erneuten Bereichsvorbereitung automatisch ein neues Spiel; ohne laufendes Spiel kein Autostart; identische Auswahl = No-op (AC2); nicht lieferbare Töne über die unveränderte REQ-020-Maschinerie aus dem Vorrat entfernt, Fehlermarken quellenbezogen — unter der alten Quelle beschädigte Töne werden beim Wechsel rehabilitiert (AC3); Quell-Ausfall (Netzwerk/HTTP/Parse) ⇒ genau eine deutsche Meldung (soundfontUnavailable, NFR-007), Töne bleiben trotzdem ausgeschlossen, späterer Quellwechsel resettet die Quelle (AC4); Wiedergaberegeln identisch (Sequenz/Ablöse, REQ-022/DD-1), Adressierung über die MIDI-Nummer (A0–C8) (AC5). Angepasst: NFR-005 (bewusste Ausnahme dokumentiert), §2 Scope (Klangquelle), §4 Begriff „Soundfont", §7 MVP (REQ-072 unter Soll), §8 Konsistenz-Check, §10 Traceability. Gebündelter Standard, Zählregeln, Spielablauf und Tastaturverhalten unverändert.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
