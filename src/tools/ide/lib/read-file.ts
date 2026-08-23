/**
 * Reading a file the user chose.
 *
 * `file.arrayBuffer()` rejects on failure, where the FileReader sites this replaces had
 * an `onload` and no `onerror`: a read that failed — a file removed between pick and
 * read, a permission change, a detached drive — left the UI waiting for nothing.
 */

import { useToastStore } from "@/tools/ide/store/toast-store";

export async function readFileBytes(file: File): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch (e) {
    throw new Error(`Could not read "${file.name}": ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** For pages that mount the toast container; tool pages keep their own error state. */
export function reportFileReadError(e: unknown): void {
  useToastStore.getState().addToast(e instanceof Error ? e.message : String(e), "error");
}
