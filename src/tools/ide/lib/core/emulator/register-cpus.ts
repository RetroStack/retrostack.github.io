/**
 * Register all CPU component types with the default registry.
 *
 * CPU implementations live in src/cpu/<name>/ — this file wires them
 * into the component registry so Machine can instantiate them from JSON configs.
 * Also initializes the CPU definition registry.
 */
import { defaultRegistry } from "./registry";
import type { Bus } from "@/tools/ide/lib/types/emulator";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getAllCpus } from "@/tools/ide/lib/cpu/registry";

let registered = false;

export function registerCpuComponents(): void {
  if (registered) return;
  registered = true;

  // Ensure all CPU definitions are registered
  registerAllCpus();

  // Register each CPU with the component registry
  for (const cpuDef of getAllCpus()) {
    const componentType = `${cpuDef.id}-cpu`;
    defaultRegistry.register(componentType, (id) => {
      return cpuDef.createEmulator(id, createPlaceholderBus());
    });
  }
}

/** Placeholder bus — gets replaced when Machine wires things up */
function createPlaceholderBus(): Bus {
  return {
    readByte: () => 0xff,
    writeByte: () => {},
    readWord: () => 0xffff,
    writeWord: () => {},
    ioRead: () => 0xff,
    ioWrite: () => {},
    checkInterrupts: () => false,
    checkNmi: () => false,
    getComponent: () => undefined,
    getComponents: () => [],
    tick: () => {},
  };
}
