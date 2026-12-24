/**
 * Storage keys for the Assembly IDE.
 *
 * These are the standalone app's names, kept byte for byte: a browser that has
 * used the IDE holds its programs, projects, layouts and ROMs under them. They
 * are not built with `createStorageKey`, so they do not follow the
 * `retrostack-<tool>-<setting>` convention; moving onto it needs a migration
 * that reads the old names once (docs/follow-ups.md, section 10).
 */

const APP = "retro-asm-ide";

/** The IndexedDB database that holds the ROMs a user has supplied. */
export const IDE_DB_NAME = APP;

/** What every localStorage key of the IDE starts with. */
const PREFIX = `${APP}:`;

/** The machine, the editor mode and the other settings that outlast a visit. */
export const IDE_STORAGE_KEY_SETTINGS = `${PREFIX}settings`;

export const IDE_STORAGE_KEY_PROJECTS = `${PREFIX}projects`;

/** Which peripherals are plugged in, per machine. */
export const IDE_STORAGE_KEY_PERIPHERALS = `${PREFIX}peripherals`;

export const IDE_STORAGE_KEY_DISPLAY_SETTINGS = `${PREFIX}display-settings`;

/** The panel layouts saved under a name. */
export const IDE_STORAGE_KEY_LAYOUT_CONFIGS = `${PREFIX}layout-configs`;

/** A program saved under a name is stored at this prefix plus the name. */
export const IDE_STORAGE_PREFIX_SAVED = `${PREFIX}saved:`;

/** The assembly program open for a machine. */
export function ideSourceKey(machineId: string): string {
  return `${PREFIX}source:${machineId}`;
}

/** The BASIC program open for a machine. */
export function ideBasicSourceKey(machineId: string): string {
  return `${PREFIX}basic-source:${machineId}`;
}

/** The panel layout. The key carries the layout version, so a build reads only what its own version wrote. */
export function ideLayoutKey(version: number): string {
  return `${PREFIX}layout:v${version}`;
}

/** Where each hidden panel group came from; versioned with the layout it describes. */
export function ideLayoutStashKey(version: number): string {
  return `${PREFIX}layout-stash:v${version}`;
}

/** A panel layout of any version, or the version stamp that builds before the versioned key wrote. */
export const IDE_LAYOUT_KEY_PATTERN = new RegExp(`^${PREFIX}layout(-version|:v\\d+)?$`);
