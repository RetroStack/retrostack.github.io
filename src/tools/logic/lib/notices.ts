/**
 * Notices: messages the editor shows the user in the NoticeBanner instead of
 * logging to the console. Pure mappings from an outcome to a notice, so the
 * wording is tested and the components stay thin.
 */

import { RECOVERY_COPY_NOT_SAVED } from "@/core/editor/hooks/useAutoSaveFailureNotice";
import { formatFileSize } from "@/core/lib/utils/formatting";
import type { ConnectResult, DeviceId, EditorNotice, LoadResult, PinName } from "@/tools/logic/lib/types";

/** The notice for a refused file; null when the file opened. */
export function loadFailureNotice(result: LoadResult): EditorNotice | null {
  if (result.ok) return null;
  return {
    kind: "error",
    title: `Could not open ${result.fileName}`,
    detail: result.detail ? `${result.error} (${result.detail})` : result.error,
  };
}

/**
 * The notice for a file that opened as something the user should know of: a
 * file of an older format, which saving will write in the current one, or a
 * snapshot, whose state Debug keeps and Run resets. Null for a circuit in the
 * current format, and for a file that did not open.
 */
export function loadSuccessNotice(result: LoadResult): EditorNotice | null {
  if (!result.ok) return null;
  const snapshot = result.kind === "snapshot";
  const migrated = result.migratedFrom !== undefined;
  if (!snapshot && !migrated) return null;
  const said = [
    migrated && `It was written in format ${result.migratedFrom} and has been brought up to date. Saving writes the current format.`,
    snapshot && "It carries every device's state. Debug goes on from where it was saved; Run starts again from power-on values.",
  ].filter(Boolean);
  return {
    kind: "info",
    title: `Opened ${snapshot ? "snapshot " : ""}${result.fileName}${migrated ? " from an older format" : ""}`,
    detail: said.join(" "),
  };
}

/**
 * Said after the notice of a snapshot opened from Files. It is not taken as
 * the sheet's file: Save writes a circuit, which would drop the state it holds.
 */
export const SNAPSHOT_KEEPS_ITS_FILE = "The snapshot stays as it is in Files: Save writes a circuit, to a file of its own.";

/** The notice for a file chosen as a frame's picture that is no picture. */
export function notAnImageNotice(fileName: string): EditorNotice {
  return { kind: "error", title: `${fileName} is not an image`, detail: "Choose a picture: a PNG, JPEG, GIF, WebP or SVG file." };
}

/** The notice for a picture past what a frame takes; sizes in bytes. */
export function pictureTooLargeNotice(fileName: string, bytes: number, limit: number): EditorNotice {
  return {
    kind: "error",
    title: `${fileName} is too large`,
    detail: `A picture can be up to ${formatFileSize(limit)}, and this one is ${formatFileSize(bytes)}. Scale it down, or save it at a lower quality, and choose it again.`,
  };
}

/** The notice for a wire the runtime refused; null when it was connected. */
export function connectionFailureNotice(result: ConnectResult): EditorNotice | null {
  if (result.ok) return null;
  return { kind: "error", title: "Wire not connected", detail: result.message };
}

/**
 * The notice for a config edit that took pins with wires on them; null when
 * no drawn wire lost its pin. The wires are left on the sheet with that end
 * loose, so the user is told where to look.
 */
export function detachedWiresNotice(result: { removedPins: readonly PinName[]; detachedWires: readonly unknown[] }): EditorNotice | null {
  const count = result.detachedWires.length;
  if (count === 0) return null;
  const pins = result.removedPins.join(", ");
  return {
    kind: "warning",
    title: count === 1 ? "1 wire is no longer attached" : `${count} wires are no longer attached`,
    detail:
      `The device no longer has ${result.removedPins.length === 1 ? "pin" : "pins"} ${pins}. ` +
      `${count === 1 ? "The wire that ended there is" : "The wires that ended there are"} still on the sheet: ` +
      `drag ${count === 1 ? "its" : "each"} loose end to another pin, or delete ${count === 1 ? "it" : "them"}.`,
  };
}

/** The notice for a run in Debug mode that stopped at a breakpoint: which, and how to go on. */
export function breakpointNotice(deviceIds: readonly DeviceId[]): EditorNotice {
  const several = deviceIds.length > 1;
  const named = several ? `${deviceIds.slice(0, -1).join(", ")} and ${deviceIds[deviceIds.length - 1]}` : deviceIds[0];
  return {
    kind: "info",
    title: `Paused at ${several ? "breakpoints" : "breakpoint"} ${named}`,
    detail: `${several ? "Their conditions" : "Its condition"} became true. Play runs on from here, and Step goes on a level at a time.`,
  };
}

/** The notice for a recovery copy that could not be put back on the sheet. */
export function recoveryFailureNotice(detail: string): EditorNotice {
  return { kind: "error", title: "The unsaved changes could not be recovered", detail: `The copy the last visit left could not be read, and has been deleted. (${detail})` };
}

/** The notice for a recovery copy the browser's storage would not take: the words every editor uses. */
export function recoveryCopyNotSavedNotice(): EditorNotice {
  return { kind: "warning", title: RECOVERY_COPY_NOT_SAVED.label, detail: RECOVERY_COPY_NOT_SAVED.detail };
}

/** What the properties panel says with nothing selected. It said "No selection", which is the state and not the way out of it. */
export const NOTHING_SELECTED = "Select a device, wire or shape to edit it";
