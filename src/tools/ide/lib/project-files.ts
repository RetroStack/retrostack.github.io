/**
 * A project's files and the editor.
 *
 * The Projects panel and the agent's project tool both open, select and
 * delete through here, so the editor is told what it holds in one place:
 * `editor-store.projectFile` is what sends edits back to the project instead
 * of to the machine's own program.
 *
 * @module tools/ide/lib/project-files
 */

import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu, hasCpu } from "@/tools/ide/lib/cpu/registry";
import { parseNum } from "@/tools/ide/lib/parse-num";
import { projectStartSource } from "@/tools/ide/lib/project-start";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useProjectStore, type Project } from "@/tools/ide/store/project-store";

/**
 * Open one of a project's files in the editor. False when the project has no
 * such file.
 *
 * What the editor held is written first - to the file it came from, or to the
 * machine's program - by `replaceSource`.
 *
 * The file opens on the machine the project was made for: a KIM-1 project
 * opened while the editor was on a TRS-80 stayed there, and was assembled as
 * Z80. A project that names a machine this build does not have opens where
 * the editor is.
 */
export function openProjectFile(projectId: string, name: string): boolean {
  const projects = useProjectStore.getState();
  const content = projects.getFileContent(projectId, name);
  if (content === null) return false;
  if (projects.activeProjectId !== projectId) projects.setActiveProject(projectId);
  useProjectStore.getState().setActiveFile(name);
  const machineId = projects.projects.find((project) => project.id === projectId)?.machineId;
  useEditorStore.getState().replaceSource(content, { fileName: name, projectFile: { projectId, name }, machineId });
  return true;
}

/**
 * Make a project the one the panel lists, and open its main file: the panel
 * marks that file as the open one, and the editor has to agree.
 */
export function selectProject(projectId: string): void {
  const projects = useProjectStore.getState();
  projects.setActiveProject(projectId);
  const project = projects.projects.find((p) => p.id === projectId);
  const first = project?.files.some((f) => f.name === project.mainFile) ? project.mainFile : project?.files[0]?.name;
  if (first !== undefined) openProjectFile(projectId, first);
}

/**
 * Start a project for the machine in use, and open it. Its first file begins
 * where that machine loads a program, as that machine's assembler writes it.
 */
export function startProject(name: string): string {
  const editor = useEditorStore.getState();
  registerAllCpus();
  const cpu = hasCpu(editor.cpu) ? getCpu(editor.cpu) : null;
  const profile = cpu?.syntaxProfiles.find((candidate) => candidate.variant === editor.syntaxVariant) ?? cpu?.defaultSyntax;
  const source = profile ? projectStartSource(name, editor.machineId, parseNum(editor.loadAddress), profile) : undefined;
  const id = useProjectStore.getState().createProject(name, editor.machineId, source);
  selectProject(id);
  return id;
}

/** Delete a file. If the editor holds it, the editor goes back to the machine's own program. */
export function deleteProjectFile(projectId: string, name: string): void {
  const open = useEditorStore.getState().projectFile;
  useProjectStore.getState().deleteFile(projectId, name);
  if (open?.projectId === projectId && open.name === name) useEditorStore.getState().closeProjectFile();
}

/** Delete a project. If the editor holds one of its files, the editor goes back to the machine's own program. */
export function deleteProject(projectId: string): void {
  const open = useEditorStore.getState().projectFile;
  useProjectStore.getState().deleteProject(projectId);
  if (open?.projectId === projectId) useEditorStore.getState().closeProjectFile();
}

/**
 * The active project as it should leave the IDE - in a ZIP, say - with what
 * was just typed into its open file already in it. Auto-save trails typing by
 * half a second, and an export inside that window used to miss the edit.
 */
export function activeProjectWithEdits(): Project | null {
  reportStorageFailure(useEditorStore.getState().flushOutgoing(), "your program");
  return useProjectStore.getState().getActiveProject();
}
