/**
 * The program in the editor: its text, saving it under a name, opening a
 * saved one, sharing it and downloading it.
 *
 * The editor holds two programs per machine, assembly and BASIC, and shows
 * one. Everything here works on the one it shows. The toolbar, the keyboard
 * shortcuts and the agent's tools all call these.
 *
 * @module tools/ide/lib/programs
 */

import type { StorageResult } from "@/core/lib/storage/storageErrors";
import { switchEditorMode } from "@/tools/ide/lib/editor-mode";
import {
  downloadBinary,
  downloadSource,
  loadNamedSource,
  saveNamedSource,
} from "@/tools/ide/lib/persistence";
import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { shareLinkFor, type ShareData, type ShareLink } from "@/tools/ide/lib/url-share";
import { copyToClipboard } from "@/tools/ide/lib/clipboard";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { useEditorStore, type EditorMode } from "@/tools/ide/store/editor-store";
import { PROGRAM_FORMATS, programFile } from "@/tools/ide/lib/program-formats";
import type { ProgramFormat } from "@/tools/ide/lib/types/machine-config";

/** The program for a mode, as the editor holds it. */
export function programText(mode: EditorMode): string {
  const editor = useEditorStore.getState();
  return mode === "basic" ? editor.basicSource : editor.source;
}

/** What the program the editor shows is called as a file. */
export function programFileName(): string {
  const { machineId, editorMode } = useEditorStore.getState();
  return `${machineId}.${editorMode === "basic" ? "bas" : "asm"}`;
}

/** Store the program the editor shows under a name, tagged with what it is. */
export function saveProgramAs(name: string): StorageResult {
  const editor = useEditorStore.getState();
  const mode = editor.editorMode;
  const result = saveNamedSource(name, programText(mode), editor.machineId, mode);
  if (!result.ok) return result;
  // The name belongs to the assembly buffer's tab. Either way the buffer is
  // written where it lives too, so the named copy is not the only one.
  if (mode === "assembly") editor.saveFile(name);
  else reportStorageFailure(editor.flushOutgoing(), "your BASIC program");
  return result;
}

/** Open a saved program in the buffer it was saved from, and show that buffer. */
export function openSavedProgram(name: string): "opened" | "not-found" | "unknown-machine" {
  const saved = loadNamedSource(name);
  if (!saved) return "not-found";
  const mode = saved.mode ?? "assembly";
  if (!useEditorStore.getState().openNamedSource(name, saved.source, saved.machineId, mode)) return "unknown-machine";
  switchEditorMode(mode);
  return "opened";
}

/**
 * Put a tutorial's step in the editor, and show it.
 *
 * A tutorial is assembly. Its step was written into the assembly buffer
 * whatever the editor was showing: in BASIC mode nothing was seen to change,
 * and the step kept the tab title of the file that had been there.
 */
export function openTutorialStep(code: string): void {
  useEditorStore.getState().replaceSource(code, { fileName: null });
  switchEditorMode("assembly");
}

/** A link that opens the program the editor shows, on this machine, with whether it can be sent. */
export function shareLink(): ShareLink {
  const editor = useEditorStore.getState();
  const link: ShareData = { source: editor.source, machineId: editor.machineId, cpu: editor.cpu, syntax: editor.syntaxVariant };
  return shareLinkFor(
    editor.editorMode === "basic" ? { ...link, source: "", mode: "basic", basicSource: editor.basicSource } : link,
  );
}

/**
 * Copy that link, as Share does, and say where its length matters. A program
 * too large for a link is not copied: the link would arrive cut short, and
 * open as a damaged one.
 */
export async function copyShareLink(): Promise<boolean> {
  const { url, status, tooBig } = shareLink();
  const toasts = useToastStore.getState();
  if (tooBig) {
    toasts.addToast(URL_LENGTH_MESSAGES.error, "error");
    return false;
  }
  if (!(await copyToClipboard(url, status === "ok" ? "Share URL copied to clipboard!" : undefined))) return false;
  if (status !== "ok") toasts.addToast(`Share URL copied to clipboard. ${URL_LENGTH_MESSAGES.warning}`, "info");
  return true;
}

/** Open a shared program, and show the buffer it went into. False when the build has no such machine. */
export function openShare(data: ShareData): boolean {
  if (!useEditorStore.getState().applyShare(data)) return false;
  showOpenedProgram();
  return true;
}

/**
 * Bring the panels in line with the mode the store was just put in - by a
 * share link read from the address bar, which the store applies itself.
 */
export function showOpenedProgram(): void {
  switchEditorMode(useEditorStore.getState().editorMode);
}

/** Download the program the editor shows as a text file. */
export function downloadProgram(): void {
  downloadSource(programText(useEditorStore.getState().editorMode), programFileName());
}

/**
 * Download the assembled binary. False when there is none to give: nothing
 * was built, or the editor shows the BASIC program, which the binary in hand
 * was not built from.
 */
/** What the download key says when there is no binary to give. It used to do nothing, without a word. */
export function noBinaryToDownload(): string {
  return useEditorStore.getState().editorMode === "basic"
    ? "There is no binary to download for a BASIC program."
    : "There is no binary to download yet. Assemble the program first.";
}

/**
 * The built program as a file: in `format`, or in the machine's own where
 * none is given. Null where there is no built program to give, which
 * `noBinaryToDownload` says the reason for.
 */
export function builtBinaryFile(format?: ProgramFormat): { bytes: Uint8Array; name: string; format: ProgramFormat } | null {
  const { editorMode, assemblyResult, machineId, programFormat } = useEditorStore.getState();
  if (editorMode === "basic" || !assemblyResult?.success || assemblyResult.binary.length === 0) return null;
  const chosen = format ?? programFormat;
  return { bytes: programFile(assemblyResult, chosen), name: `${machineId}.${PROGRAM_FORMATS[chosen].extension}`, format: chosen };
}

/** Download the built program, as the machine's own kind of file or as the kind asked for. False where there is none. */
export function downloadBuiltBinary(format?: ProgramFormat): boolean {
  const file = builtBinaryFile(format);
  if (!file) return false;
  downloadBinary(file.bytes, file.name);
  return true;
}
