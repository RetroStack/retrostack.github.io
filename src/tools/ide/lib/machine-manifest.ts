/**
 * Machine manifest — derives machine metadata from JSON configs.
 * Single source of truth for the machine dropdown and config loading.
 */

import machineLoaders from "@/tools/ide/lib/machines";
import type { MachineConfig, CpuType } from "@/tools/ide/lib/types/machine-config";
import type { SyntaxVariant } from "@/tools/ide/lib/types/assembler";

export interface MachineManifestEntry {
  id: string;
  label: string;
  cpu: CpuType;
  cpuLabel: string;
  defaultSyntax: SyntaxVariant;
}

let cachedManifest: MachineManifestEntry[] | null = null;

/**
 * Get the machine manifest. On first call, loads all configs to extract metadata.
 * Subsequent calls return the cached result.
 */
export async function getMachineManifest(): Promise<MachineManifestEntry[]> {
  if (cachedManifest) return cachedManifest;

  const entries: MachineManifestEntry[] = [];
  const ids = Object.keys(machineLoaders);

  const configs = await Promise.all(
    ids.map((id) => machineLoaders[id]().then((mod) => (mod.default ?? mod) as MachineConfig))
  );

  for (const config of configs) {
    entries.push({
      id: config.id,
      label: config.name,
      cpu: config.cpu,
      cpuLabel: config.cpuLabel,
      defaultSyntax: config.defaultSyntax,
    });
  }

  cachedManifest = entries;
  return entries;
}

/**
 * Load a machine config by ID.
 */
export async function loadMachineConfig(id: string): Promise<MachineConfig | null> {
  const loader = machineLoaders[id];
  if (!loader) return null;
  const mod = await loader();
  return (mod.default ?? mod) as MachineConfig;
}

/**
 * Get all available machine IDs.
 */
export function getMachineIds(): string[] {
  return Object.keys(machineLoaders);
}
