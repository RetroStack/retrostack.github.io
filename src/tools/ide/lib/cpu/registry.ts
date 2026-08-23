import type { CpuDefinition } from "@/tools/ide/lib/types/cpu-definition";

const cpuRegistry = new Map<string, CpuDefinition>();

export function registerCpu(def: CpuDefinition): void {
  cpuRegistry.set(def.id, def);
}

export function getCpu(id: string): CpuDefinition {
  const def = cpuRegistry.get(id);
  if (!def) throw new Error(`Unknown CPU: ${id}`);
  return def;
}

export function getAllCpus(): CpuDefinition[] {
  return [...cpuRegistry.values()];
}

export function hasCpu(id: string): boolean {
  return cpuRegistry.has(id);
}
