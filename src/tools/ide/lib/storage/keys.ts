/**
 * Storage keys for the Assembly IDE.
 *
 * The localStorage names follow the site's `retrostack-<tool>-<setting>`
 * convention. The IDE came in as a standalone app whose names began
 * `retro-asm-ide:`; a browser that holds those has them moved to these, name
 * for name, by `adoption.ts`, so a key family added here needs nothing there.
 *
 * The database is the exception: an IndexedDB database cannot be renamed, so
 * the ROMs a user has supplied stay where the standalone app put them.
 */

import { createStorageKey } from "@/core/lib/storage/keyGenerator";

const key = (name: string) => createStorageKey("ide", name);

/** The IndexedDB database that holds the ROMs a user has supplied. The standalone app's name, kept. */
export const IDE_DB_NAME = "retro-asm-ide";

/**
 * A saved machine state is kept in that database, beside the ROMs, under this
 * prefix, the machine's id and the slot's name. A machine's id holds no
 * colon, so one machine's prefix is never the start of another's.
 */
export function ideStateKeyPrefix(machineId: string): string {
  return `state:${machineId}:`;
}

export function ideStateKey(machineId: string, slotName: string): string {
  return `${ideStateKeyPrefix(machineId)}${slotName}`;
}

/** The type an assembly program is saved as in Files, and the tool that wrote it. */
export const IDE_ASSEMBLY_TYPE_ID = "assembly";
export const IDE_TOOL_ID = "ide";

/** What every localStorage key of the IDE starts with. */
export const IDE_STORAGE_PREFIX = key("");

/** What they started with in the standalone app, and in this site until the names were moved. */
export const IDE_LEGACY_STORAGE_PREFIX = "retro-asm-ide:";

/** The machine, the editor mode and the other settings that outlast a visit. */
export const IDE_STORAGE_KEY_SETTINGS = key("settings");

export const IDE_STORAGE_KEY_PROJECTS = key("projects");

/** Which peripherals are plugged in, per machine. */
export const IDE_STORAGE_KEY_PERIPHERALS = key("peripherals");

export const IDE_STORAGE_KEY_DISPLAY_SETTINGS = key("display-settings");

/** The panel layouts saved under a name. */
export const IDE_STORAGE_KEY_LAYOUT_CONFIGS = key("layout-configs");

/** A program saved under a name is stored at this prefix plus the name. */
export const IDE_STORAGE_PREFIX_SAVED = `${key("saved")}:`;

/** The assembly program open for a machine. */
export function ideSourceKey(machineId: string): string {
  return `${key("source")}:${machineId}`;
}

/** The BASIC program open for a machine. */
export function ideBasicSourceKey(machineId: string): string {
  return `${key("basic-source")}:${machineId}`;
}

/** The panel layout. The key carries the layout version, so a build reads only what its own version wrote. */
export function ideLayoutKey(version: number): string {
  return `${key("layout")}:v${version}`;
}

/** Where each hidden panel group came from; versioned with the layout it describes. */
export function ideLayoutStashKey(version: number): string {
  return `${key("layout-stash")}:v${version}`;
}

/** A panel layout of any version, or the version stamp that builds before the versioned key wrote. */
export const IDE_LAYOUT_KEY_PATTERN = new RegExp(`^${key("layout")}(-version|:v\\d+)?$`);
