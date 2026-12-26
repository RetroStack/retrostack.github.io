/**
 * The Assembly Converter's files: a source file in, and the converted
 * program out. The page's buttons and its agent tools both go through here.
 *
 * @module tools/ide/lib/converter-files
 */

import { downloadSource } from "@/tools/ide/lib/persistence";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { sourceFileText } from "@/tools/ide/lib/source-file";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

/** What the converted output is saved as: named for the syntax it is in. */
export function convertedFileName(): string {
  return `converted-${useConverterStore.getState().toVariant}.asm`;
}

/** Put a source file's text in the source pane, and detect its syntax as a paste does. */
export function openConverterSource(text: string): void {
  useConverterStore.getState().setInputSource(text);
  useConverterStore.getState().autoDetect();
}

/** Open a file the user chose, as Open does. False, with the reason said, where it is not opened. */
export async function openConverterFile(file: File): Promise<boolean> {
  let bytes: Uint8Array;
  try {
    bytes = await readFileBytes(file);
  } catch (e) {
    reportFileReadError(e);
    return false;
  }
  const source = sourceFileText(file.name, bytes);
  if (!source.ok) {
    useToastStore.getState().addToast(source.reason, "error");
    return false;
  }
  openConverterSource(source.text);
  return true;
}

/** Save the converted output as a file, as Download does. */
export function downloadConverted(): void {
  downloadSource(useConverterStore.getState().outputSource, convertedFileName());
}
