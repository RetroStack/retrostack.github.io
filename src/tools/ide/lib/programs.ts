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
import { encodeShareUrl, type ShareData } from "@/tools/ide/lib/url-share";
import { useEditorStore, type EditorMode } from "@/tools/ide/store/editor-store";
import { programImage } from "@/tools/ide/lib/core/assembler/segments";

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

/** A link that opens the program the editor shows, on this machine. */
export function shareLink(): string {
  const editor = useEditorStore.getState();
  const link: ShareData = { source: editor.source, machineId: editor.machineId, cpu: editor.cpu, syntax: editor.syntaxVariant };
  return encodeShareUrl(
    editor.editorMode === "basic" ? { ...link, source: "", mode: "basic", basicSource: editor.basicSource } : link,
  );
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

export function downloadBuiltBinary(): boolean {
  const { editorMode, assemblyResult, machineId } = useEditorStore.getState();
  if (editorMode === "basic" || !assemblyResult?.success || assemblyResult.binary.length === 0) return false;
  downloadBinary(programImage(assemblyResult.segments).bytes, `${machineId}.bin`);
  return true;
}
