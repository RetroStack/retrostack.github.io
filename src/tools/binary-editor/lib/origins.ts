/**
 * Where a document came from, in the words every page uses.
 *
 * A card said "Char ROM" and "Shared", the library's filter "Character ROM"
 * and "Shared Link", and the editor's File Info showed the stored value
 * itself. This is the one vocabulary.
 *
 * @module tools/binary-editor/lib/origins
 */
import type { DocumentOrigin } from "@/tools/binary-editor/lib/types";

export const ORIGIN_LABELS: Record<DocumentOrigin, string> = {
  uploaded: "Uploaded",
  created: "Created",
  "character-editor": "Character ROM",
  shared: "Shared Link",
};

/** The label for a stored origin. One this build does not know is shown as it is stored. */
export function originLabel(origin: string): string {
  return (ORIGIN_LABELS as Record<string, string>)[origin] ?? origin;
}
