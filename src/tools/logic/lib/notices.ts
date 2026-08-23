/**
 * Notices: messages the editor shows the user in the NoticeBanner instead of
 * logging to the console. Pure mappings from an outcome to a notice, so the
 * wording is tested and the components stay thin.
 */

import type { ConnectResult, EditorNotice, LoadResult } from "@/tools/logic/lib/types";

/** The notice for a refused file; null when the file opened. */
export function loadFailureNotice(result: LoadResult): EditorNotice | null {
  if (result.ok) return null;
  return {
    kind: "error",
    title: `Could not open ${result.fileName}`,
    detail: result.detail ? `${result.error} (${result.detail})` : result.error,
  };
}

/** The notice for a wire the runtime refused; null when it was connected. */
export function connectionFailureNotice(result: ConnectResult): EditorNotice | null {
  if (result.ok) return null;
  return { kind: "error", title: "Wire not connected", detail: result.message };
}
