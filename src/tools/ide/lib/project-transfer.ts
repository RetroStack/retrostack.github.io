/**
 * The user-facing halves of project export/import, shared by the Tools menu and the
 * project tree: pick the active project or a file, run the pure conversion, report.
 */

import { exportProjectAsZip, importProjectFromZip } from "@/tools/ide/lib/project-export";
import { activeProjectWithEdits } from "@/tools/ide/lib/project-files";
import { triggerDownload } from "@/core/lib/download";
import { useProjectStore } from "@/tools/ide/store/project-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { readFileBytes, reportFileReadError } from "@/tools/ide/lib/read-file";
import { toSafeFileName } from "@/core/lib/downloadName";

/** The file name a project's ZIP is saved under. */
export function projectArchiveName(project: { name: string }): string {
  return toSafeFileName(project.name, "zip", "project");
}

/** Download the active project as a ZIP; false (with a hint) when none is selected. */
export function exportActiveProject(): boolean {
  const project = activeProjectWithEdits();
  if (!project) {
    useToastStore.getState().addToast("Select a project to export.", "info");
    return false;
  }
  triggerDownload(exportProjectAsZip(project), projectArchiveName(project));
  return true;
}

/** Import an archive the user chose into a new project and make it active. */
export async function importProjectArchive(file: File): Promise<boolean> {
  let bytes: Uint8Array;
  try {
    bytes = await readFileBytes(file);
  } catch (e) {
    // A file removed between the pick and the read, or a drive that went away: said, where the rejection went unheard.
    reportFileReadError(e);
    return false;
  }
  const result = importProjectFromZip(bytes);
  if (!result.ok) {
    useToastStore.getState().addToast(`Import failed: ${result.error}`, "error");
    return false;
  }
  useProjectStore.getState().importProject(result.manifest, result.files);
  useToastStore.getState().addToast(`Imported project "${result.manifest.name}".`, "success");
  return true;
}

/** Open the browser's file picker for a .zip and import the choice. */
export function pickProjectArchive(): void {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".zip,application/zip";
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) void importProjectArchive(file);
  };
  input.click();
}
