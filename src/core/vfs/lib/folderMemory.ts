/**
 * Which folder a Save dialog opens in
 *
 * Pure, so the rule is testable without a filesystem or a browser. The tool id
 * is a parameter rather than an enumerated list, so core still names no tool.
 *
 * @module core/vfs/lib/folderMemory
 */

import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { createLocalStorageWrapper } from "@/core/lib/storage/interfaces";
import { ROOT_PATH } from "@/core/vfs/lib/path";
import { defaultFolderFor } from "@/core/vfs/lib/fileTypes";
import { vfsLastFolderKey } from "@/core/vfs/lib/keys";

export interface InitialFolderInput {
  /** The folder of the document already open, if there is one. */
  currentFolder?: string | null;
  /** The folder this tool last saved into. */
  remembered?: string | null;
  /** Whether that remembered folder still exists. */
  rememberedExists?: boolean;
  /** The type's default folder. */
  typeFolder?: string | null;
  /** Whether *that* still exists - a user may have deleted it. */
  typeFolderExists?: boolean;
}

/**
 * Pick the folder to open in, most specific first.
 *
 * 1. Where the open document already lives. Saving next to what you are editing
 *    is nearly always right, and beats any remembered preference.
 * 2. Where this tool last saved - the user's own habit.
 * 3. The type's default folder.
 * 4. The root, which always exists.
 *
 * A remembered or default folder that has since been deleted is skipped rather
 * than resurrected: the folders are the user's to remove.
 */
export function resolveInitialFolder(input: InitialFolderInput): string {
  if (input.currentFolder) return input.currentFolder;
  if (input.remembered && input.rememberedExists !== false) return input.remembered;
  if (input.typeFolder && input.typeFolderExists !== false) return input.typeFolder;
  return ROOT_PATH;
}

/** What this tool last saved into, or null. */
export function readLastFolder(
  toolId: string,
  storage: IKeyValueStorage = createLocalStorageWrapper(),
): string | null {
  return storage.getItem(vfsLastFolderKey(toolId));
}

/**
 * Remember where this tool just saved.
 *
 * Never throws: failing a completed save because a preference could not be
 * recorded would be the wrong trade.
 */
export function writeLastFolder(
  toolId: string,
  folder: string,
  storage: IKeyValueStorage = createLocalStorageWrapper(),
): void {
  try {
    storage.setItem(vfsLastFolderKey(toolId), folder);
  } catch {
    // The save landed; only the convenience is lost.
  }
}

/** The default folder for a type, for callers that have only the type id. */
export function typeFolderFor(typeId: string): string {
  return defaultFolderFor(typeId);
}
