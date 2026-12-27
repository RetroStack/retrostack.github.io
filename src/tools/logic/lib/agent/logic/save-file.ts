/**
 * Save's binding: the document as Download writes it.
 *
 * It serves logic_save_file and the showcase's devices_save_file, which is
 * the same tool on a demo: both sheets are the one editor.
 *
 * @module tools/logic/lib/agent/logic/save-file
 */

import { textOutput } from "@/core/agent/lib/files";
import type { SavedSchematic } from "@/tools/logic/lib/types";

interface SavingSheet {
  captureDocument(options: { includeState: boolean }): SavedSchematic;
  markSaved(): void;
}

interface SaveFileInput {
  kind?: "circuit" | "snapshot";
  download?: boolean;
  offset?: number;
  limit?: number;
}

/**
 * The sheet as a file: the circuit, or a snapshot with every device's state.
 * `file` is read when it is called, so the sheet marked saved is the one
 * that is open by then.
 */
export function saveFileOutput(file: () => SavingSheet, { kind, download, offset, limit }: SaveFileInput, ctx: { commit(change: () => void): void }) {
  const snapshot = kind === "snapshot";
  const json = JSON.stringify(file().captureDocument({ includeState: snapshot }), null, 2);
  const output = textOutput(json, { name: snapshot ? "schematic-snapshot.json" : "schematic.json", type: "application/json", download, offset, limit });
  // A download puts the file in the user's hands, as Download does. Text
  // returned to the caller does not: the user still has no file.
  if (download) ctx.commit(() => file().markSaved());
  return output;
}
