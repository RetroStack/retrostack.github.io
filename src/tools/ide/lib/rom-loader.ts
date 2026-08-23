/**
 * ROM file loading infrastructure.
 * Tries a user override, then a fetch cache, then the network; sends the result to the worker.
 *
 * The two IndexedDB namespaces are load-bearing. They used to share one key, so a ROM
 * fetched from /roms/ and written back "for next time" was indistinguishable from one the
 * user uploaded: the UI labelled every cached default as "Custom", and a deploy could
 * never replace a ROM already cached on a client.
 */

import type { MachineConfig, RomSource } from "@/tools/ide/lib/types/machine-config";
import { loadRom, saveRom, deleteRom, listRomKeys } from "@/tools/ide/lib/persistence";

/** A ROM the user supplied. Survives deploys; only the user clears it. */
export const romUserKey = (machineId: string, componentId: string) =>
  `rom-user:${machineId}:${componentId}`;

/** A copy of a shipped ROM, kept to avoid refetching. Disposable. */
export const romCacheKey = (machineId: string, componentId: string) =>
  `rom-cache:${machineId}:${componentId}`;

export interface RomLoadReport {
  /** componentIds handed to the worker. */
  loaded: string[];
  /** componentIds with no data available anywhere. */
  missing: string[];
  /** Human-readable problems worth surfacing (a bad response, a failed cache write). */
  errors: string[];
}

/** Set once the legacy scan has completed, so later sessions skip it. */
const MIGRATION_MARKER = "retro-asm-ide:rom-migration";

/** The pre-namespace key shape, `machineId:componentId`: one colon, no prefix. */
const LEGACY_KEY = /^[^:]+:[^:]+$/;

let migration: Promise<void> | null = null;

/** Test helper — lets a suite exercise migration more than once per module load. */
export function resetRomMigration(): void {
  migration = null;
  try {
    localStorage.removeItem(MIGRATION_MARKER);
  } catch {
    // No storage, nothing to clear.
  }
}

function migrationDone(): boolean {
  try {
    return localStorage.getItem(MIGRATION_MARKER) === "1";
  } catch {
    return false;
  }
}

/**
 * Move pre-namespace records into the user namespace.
 *
 * Existing records are an unknowable mix of user uploads and cached defaults. Treating
 * them all as user overrides mislabels some cached defaults as "Custom" — cosmetic, and
 * the Reset button fixes it. Treating them as cache would silently destroy real uploads.
 * Cosmetic wrongness beats data loss. Only keys of the legacy shape are touched; an
 * override the user has saved since wins over the legacy copy; a record that cannot be
 * read is left where it is.
 */
async function migrateLegacyKeys(): Promise<void> {
  if (migrationDone()) return;
  try {
    const keys = await listRomKeys();
    for (const key of keys.filter((k) => LEGACY_KEY.test(k))) {
      let data: Uint8Array | null;
      try {
        data = await loadRom(key);
      } catch {
        continue;
      }
      if (data) {
        const target = `rom-user:${key}`;
        if ((await loadRom(target)) === null) await saveRom(target, data);
      }
      await deleteRom(key);
    }
    try {
      localStorage.setItem(MIGRATION_MARKER, "1");
    } catch {
      // Then the scan runs again next session; it is idempotent.
    }
  } catch {
    // Best-effort: without the marker, the next session tries again.
  }
}

/** Once per session; a load that arrives while the scan runs waits for the same pass. */
function ensureMigrated(): Promise<void> {
  return (migration ??= migrateLegacyKeys());
}

/** Reject an "ok" response that is plainly not a ROM — a SPA 404 page, or an empty body. */
function validateRomResponse(resp: Response, bytes: Uint8Array, file: string): string | null {
  const type = resp.headers.get("content-type") ?? "";
  if (type.includes("text/html")) {
    return `${file}: server returned an HTML page, not a ROM image (is the file present in public/roms/?)`;
  }
  if (bytes.length === 0) {
    return `${file}: server returned an empty file`;
  }
  return null;
}

/**
 * Load all non-base64 ROMs for a machine config.
 */
export async function loadMachineRoms(
  config: MachineConfig,
  sendToWorker: (componentId: string, data: Uint8Array) => void,
): Promise<RomLoadReport> {
  await ensureMigrated();

  const report: RomLoadReport = { loaded: [], missing: [], errors: [] };

  // ROMs are independent of one another; fetching them in sequence made machine load
  // take one network round-trip per ROM.
  await Promise.all(
    config.roms.map(async (rom) => {
      let data: Uint8Array | null = null;

      // 1. A user override always wins, including over a newer shipped ROM.
      try {
        data = await loadRom(romUserKey(config.id, rom.componentId));
      } catch {
        // IndexedDB unavailable — fall through to the network.
      }

      // 2. base64 ROMs are decoded by the worker from the config itself.
      if (!data && rom.base64) return;

      // 3. The fetch cache.
      if (!data) {
        try {
          data = await loadRom(romCacheKey(config.id, rom.componentId));
        } catch {
          /* fall through */
        }
      }

      // 4. The network.
      if (!data && rom.file) {
        try {
          const resp = await fetch(`/roms/${encodeURIComponent(rom.file)}`);
          if (resp.ok) {
            const bytes = new Uint8Array(await resp.arrayBuffer());
            const problem = validateRomResponse(resp, bytes, rom.file);
            if (problem) {
              if (!rom.optional) report.errors.push(problem);
            } else {
              data = bytes;
              try {
                await saveRom(romCacheKey(config.id, rom.componentId), bytes);
              } catch {
                // Caching is an optimisation; the ROM still works this session.
              }
            }
          }
        } catch {
          // Offline or blocked — reported below as missing.
        }
      }

      if (data) {
        sendToWorker(rom.componentId, data);
        report.loaded.push(rom.componentId);
      } else if (!rom.optional) {
        report.missing.push(rom.componentId);
      }
    }),
  );

  return report;
}

/** Does the user hold an override for this slot? */
export async function hasUserRom(machineId: string, componentId: string): Promise<boolean> {
  try {
    return (await loadRom(romUserKey(machineId, componentId))) !== null;
  } catch {
    return false;
  }
}

/** Store a user-supplied ROM. */
export async function saveUserRom(
  machineId: string,
  componentId: string,
  data: Uint8Array,
): Promise<void> {
  await saveRom(romUserKey(machineId, componentId), data);
}

/**
 * Drop a user override and return the shipped ROM, so the caller can hand it to the
 * emulator. The old implementation deleted the record and optimistically relabelled the
 * slot "loaded" without re-fetching or telling anyone — the emulator kept running the
 * override until a full reload.
 */
export async function clearUserRom(
  config: MachineConfig,
  componentId: string,
): Promise<Uint8Array | null> {
  await deleteRom(romUserKey(config.id, componentId));

  const rom = config.roms.find((r) => r.componentId === componentId);
  if (!rom?.file) return null;

  try {
    const cached = await loadRom(romCacheKey(config.id, componentId));
    if (cached) return cached;
  } catch {
    /* fall through to network */
  }

  try {
    const resp = await fetch(`/roms/${encodeURIComponent(rom.file)}`);
    if (!resp.ok) return null;
    const bytes = new Uint8Array(await resp.arrayBuffer());
    if (validateRomResponse(resp, bytes, rom.file)) return null;
    await saveRom(romCacheKey(config.id, componentId), bytes);
    return bytes;
  } catch {
    return null;
  }
}

/** Get ROM description from config by componentId */
export function getRomDescription(config: MachineConfig, componentId: string): string {
  const rom = config.roms.find((r: RomSource) => r.componentId === componentId);
  return rom?.description ?? componentId;
}
