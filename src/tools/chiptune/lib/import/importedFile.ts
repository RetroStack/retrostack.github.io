/**
 * The file the import page is given, whichever kind it is.
 *
 * A song file is text and a MIDI file is not, so the bytes are looked at
 * before they are read as either: a file that begins as MIDI does is one,
 * whatever it is called, and so is a file called `.mid` that turns out not to
 * be, which is then told it is no MIDI file and not that it is bad JSON.
 *
 * The import page and its agent tool both read through here.
 *
 * @module tools/chiptune/lib/import/importedFile
 */

import { decodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import { decodeMidiFile, isMidiFile } from "@/tools/chiptune/lib/import/midiImport";
import type { ValidationIssue } from "@/tools/chiptune/lib/model/validate";
import type { Song } from "@/tools/chiptune/lib/types";

/** What a file was read as: a song of this tool's own, or a MIDI file's notes. */
export type ImportedKind = "song" | "midi";

export interface ImportedFile {
  kind: ImportedKind;
  song: Song;
  /** A song file's repairs, or what a MIDI file had that a chip song cannot hold. */
  issues: ValidationIssue[];
}

/** What the file box offers: a song file's and a MIDI file's extensions and types. */
export const IMPORT_ACCEPT = ".json,application/json,.mid,.midi,audio/midi";

/** What is said over the list of issues, by what the file was. */
export const IMPORT_ISSUES_HEADING: Record<ImportedKind, string> = {
  song: "This song needed repairing before it could be opened:",
  midi: "Not everything in this MIDI file fits a chip song:",
};

/** Read a file's bytes as a song. Throws an `Error` whose message can be shown as it is. */
export function decodeImportedFile(bytes: Uint8Array, fileName?: string): ImportedFile {
  if (isMidiFile(bytes) || /\.(mid|midi|smf)$/i.test(fileName ?? "")) return { kind: "midi", ...decodeMidiFile(bytes, fileName) };
  return { kind: "song", ...decodeSongFile(new TextDecoder().decode(bytes)) };
}
