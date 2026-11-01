import type { NoteCatalog as NoteCatalogContract, NoteManifest } from '../core/types';
import { compareNotes, formatNote, type Note } from '../domain/music/note';

/**
 * Tone-data catalog backed by the build-time manifest (design.md §4.3, DD-9).
 * The catalog is the only place that knows the file naming convention
 * (REQ-021) — `<canonical note string>.mp3` under `<base>/assets/`, where
 * `<base>` is the Vite base URL so sub-directory deployments resolve.
 */
export class NoteCatalog implements NoteCatalogContract {
  private readonly notes: readonly Note[];

  /** @param manifest build-time manifest of the bundled MP3 tones */
  constructor(manifest: NoteManifest) {
    this.notes = [...manifest.notes].sort(compareNotes);
  }

  /** All bundled tones, ascending by pitch. */
  availableNotes(): readonly Note[] {
    return this.notes;
  }

  /** Bundle path of the MP3 file for one tone (e.g. `/gehoerbildung/assets/Fis3.mp3`). */
  filePath(note: Note): string {
    return `${import.meta.env.BASE_URL}assets/${formatNote(note)}.mp3`;
  }
}
