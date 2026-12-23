/**
 * What this browser and device can give the assistant: a GPU, the build of a
 * model it runs, and room to store one.
 *
 * Nothing here downloads anything. Asking WebGPU for an adapter and the
 * browser for a storage estimate are both local.
 *
 * @module core/agent/assistant/lib/capabilities
 */

import type { ModelVariant } from "@/core/agent/assistant/lib/models";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER } from "@/core/lib/storage/keys";

/** The parts of WebGPU asked about here; TypeScript's DOM library has no WebGPU types yet. */
export interface GpuLike {
  requestAdapter(options?: { powerPreference?: "high-performance" | "low-power" }): Promise<{
    features: { has(feature: string): boolean };
    limits: { maxBufferSize: number };
  } | null>;
}

export interface GpuReport {
  /** The GPU has 16-bit shaders, so it runs the smaller, faster builds. */
  shaderF16: boolean;
  /** The largest buffer it can allocate, in bytes. */
  maxBufferBytes: number;
}

function navigatorGpu(): GpuLike | undefined {
  return typeof navigator === "undefined" ? undefined : (navigator as Navigator & { gpu?: GpuLike }).gpu;
}

/**
 * Whether the browser has WebGPU at all, whatever its GPU. A browser can have
 * it and still give no adapter: a graphics driver on its blocklist, or
 * hardware acceleration turned off. `probeGpu` answers null for both, and
 * this is what tells them apart.
 */
export function hasWebGpu(gpu: GpuLike | undefined = navigatorGpu()): boolean {
  return gpu !== undefined;
}

/** What the GPU offers, without opening a device. Null where there is no WebGPU or no adapter. */
export async function probeGpu(gpu: GpuLike | undefined = navigatorGpu()): Promise<GpuReport | null> {
  if (!gpu) return null;
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return null;
    return { shaderF16: adapter.features.has("shader-f16"), maxBufferBytes: adapter.limits.maxBufferSize };
  } catch (cause) {
    // Not the same as having no GPU, though it is answered the same way: say why.
    console.warn("The assistant could not ask WebGPU for an adapter:", cause);
    return null;
  }
}

/** The bytes the browser will still let the site store, or null where it does not say. */
export async function storageHeadroom(
  storage: Pick<StorageManager, "estimate"> | undefined = typeof navigator === "undefined" ? undefined : navigator.storage,
): Promise<number | null> {
  if (!storage?.estimate) return null;
  try {
    const { quota, usage } = await storage.estimate();
    return quota === undefined ? null : Math.max(0, quota - (usage ?? 0));
  } catch {
    return null;
  }
}

/** Room on top of the files themselves, for the cache's own bookkeeping. */
export const STORAGE_MARGIN = 1.1;

export type StorageCheck = { ok: true } | { ok: false; needBytes: number; freeBytes: number };

/**
 * Whether a download fits. Where the browser does not say how much room is
 * left, the download is let through: it fails cleanly if it runs out.
 */
export function checkStorage(variant: Pick<ModelVariant, "downloadBytes">, headroom: number | null): StorageCheck {
  if (headroom === null) return { ok: true };
  const needBytes = Math.ceil(variant.downloadBytes * STORAGE_MARGIN);
  return headroom >= needBytes ? { ok: true } : { ok: false, needBytes, freeBytes: headroom };
}

/**
 * Whether to offer the assistant at all: the browser has WebGPU, and it is
 * not an automated one. Tests and screenshots then never see it, unless a
 * spec asks for it through `CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER`.
 */
export function offersAssistant(nav: Pick<Navigator, "webdriver"> & { gpu?: unknown }, storage: IKeyValueStorage): boolean {
  if (!("gpu" in nav) || !nav.gpu) return false;
  return !nav.webdriver || storage.getItem(CORE_STORAGE_KEY_ASSISTANT_UNDER_WEBDRIVER) === "true";
}
