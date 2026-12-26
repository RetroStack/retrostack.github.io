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
import { loadRom, saveRom, deleteRom } from "@/tools/ide/lib/persistence";
import { parseNum } from "@/tools/ide/lib/parse-num";
import { errorMessage } from "@/core/lib/errors";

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
  /** What to say of a ROM that was loaded and is not the size of its slot: no error, and worth knowing of a machine that does not boot. */
  notes: string[];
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
  const report: RomLoadReport = { loaded: [], missing: [], errors: [], notes: [] };
  // Said once however many reads and writes fail: it is one store, and one
  // cause. Every failure used to be caught and dropped, so a store that could
  // be neither read nor written looked like one with nothing in it.
  const storageFailed = (e: unknown) => {
    const problem = `ROM storage unavailable: ${errorMessage(e)}`;
    if (!report.errors.includes(problem)) report.errors.push(problem);
  };

  // ROMs are independent of one another; fetching them in sequence made machine load
  // take one network round-trip per ROM.
  await Promise.all(
    config.roms.map(async (rom) => {
      let data: Uint8Array | null = null;

      // 1. A user override always wins, including over a newer shipped ROM.
      try {
        data = await loadRom(romUserKey(config.id, rom.componentId));
      } catch (e) {
        // IndexedDB unavailable — fall through to the network.
        storageFailed(e);
      }

      // 2. base64 ROMs are decoded by the worker from the config itself.
      if (!data && rom.base64) return;

      // 3. The fetch cache.
      if (!data) {
        try {
          data = await loadRom(romCacheKey(config.id, rom.componentId));
        } catch (e) {
          storageFailed(e);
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
              } catch (e) {
                // Caching is an optimisation; the ROM still works this session.
                storageFailed(e);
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
        // As the upload dialog says of an image when it is chosen: this one is loaded on every visit.
        const note = romSizeNote(config, rom.componentId, data.length);
        if (note) report.notes.push(note);
      } else if (!rom.optional) {
        report.missing.push(rom.componentId);
      }
    }),
  );

  return report;
}

/**
 * Does the user hold an override for this slot? Rejects when the store cannot
 * be read: "no" would be an answer, and it drew an uploaded ROM as the shipped one.
 */
export async function hasUserRom(machineId: string, componentId: string): Promise<boolean> {
  return (await loadRom(romUserKey(machineId, componentId))) !== null;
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
    try {
      await saveRom(romCacheKey(config.id, componentId), bytes);
    } catch {
      // The copy is an optimisation. The ROM was fetched, and that is what was asked for.
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * What to say of an image that is not the size of the ROM it goes into; null
 * when it is, or when the ROM's size is not known. It is loaded either way:
 * a short one leaves the rest of the ROM reading FFH, and a long one is cut.
 */
export function romSizeNote(config: MachineConfig, componentId: string, bytes: number): string | null {
  const component = config.components.find((c) => c.id === componentId);
  const size = parseNum((component?.config?.size as string | number | undefined) ?? "");
  if (Number.isNaN(size) || bytes === size) return null;
  const sizes = `${getRomDescription(config, componentId)}: the image is ${bytes.toLocaleString("en-US")} bytes and the ROM holds ${size.toLocaleString("en-US")}.`;
  return bytes < size ? `${sizes} The rest of it reads FFH.` : `${sizes} Only the first ${size.toLocaleString("en-US")} are used.`;
}

/** Get ROM description from config by componentId */
export function getRomDescription(config: MachineConfig, componentId: string): string {
  const rom = config.roms.find((r: RomSource) => r.componentId === componentId);
  return rom?.description ?? componentId;
}
