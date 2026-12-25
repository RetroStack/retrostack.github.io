/**
 * What deleting from Files asks: of a file, of a folder (which takes what is
 * inside it), and of an item not yet looked at, which may be either.
 *
 * The page's dialog and the agent's question are built here. The page shows
 * the name as it is; the agent's question escapes it and gives the whole
 * path in its message, since two folders can each hold a "notes.txt".
 *
 * @module tools/files/lib/deleteQuestion
 */

import { deleteQuestion } from "@/core/agent/lib/confirmText";

const CONSEQUENCE = {
  file: "removed from Files. This cannot be undone.",
  folder: "removed from Files with everything inside it. This cannot be undone.",
  unknown: "removed from Files, with anything inside it. This cannot be undone.",
} as const;

export function deleteNodeQuestion(
  target: { name: string; kind?: "file" | "folder"; path?: string },
  quote?: (name: string) => string,
): { title: string; message: string; confirmLabel: string } {
  const consequence = CONSEQUENCE[target.kind ?? "unknown"];
  const asked = deleteQuestion([target.name], "items", consequence, quote);
  return target.path ? { ...asked, message: deleteQuestion([target.path], "items", consequence, quote).message } : asked;
}
