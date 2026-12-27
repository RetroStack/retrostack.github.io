import { triggerDownload } from "@/core/lib/download";
import { PROJECT_FILE_MEDIA_TYPE, type ProjectFileText } from "@/tools/schematics/lib/storage/projectFiles";

/** Hands a project's file to the browser to save: the card's and the viewer's Download Project File. */
export function downloadProjectFile({ name, text }: ProjectFileText): void {
  triggerDownload(new Blob([text], { type: PROJECT_FILE_MEDIA_TYPE }), name);
}
