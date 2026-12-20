/**
 * Which Monaco model the editor shows.
 *
 * One model per buffer: a machine's assembly program, its BASIC program, and
 * each project file. A model carries its own undo history, and with a single
 * model for everything, showing another buffer was an edit to the one before
 * it - so the first undo after a switch brought the other buffer's text back
 * into this one, and auto-save stored it there.
 */
import type { EditorMode, ProjectFileRef } from "@/tools/ide/store/editor-store";

export interface EditorBuffer {
  machineId: string;
  editorMode: EditorMode;
  /** The project file the assembly buffer holds, if it is one. */
  projectFile: ProjectFileRef | null;
}

export function editorModelPath({ machineId, editorMode, projectFile }: EditorBuffer): string {
  // Each part is escaped, so no name can spell another buffer's path.
  const parts =
    editorMode === "assembly" && projectFile
      ? ["project", projectFile.projectId, projectFile.name]
      : ["machine", machineId, editorMode];
  return parts.map(encodeURIComponent).join("/");
}
