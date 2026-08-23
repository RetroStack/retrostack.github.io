/**
 * Peripheral plugin registry — central catalog of available peripheral devices.
 *
 * Plugins register themselves here. The ConfigPanel queries this registry
 * to show compatible peripherals for the current machine.
 */

import type { PeripheralPlugin, PeripheralCategory } from "@/tools/ide/lib/types/peripheral-plugin";

class PeripheralRegistry {
  private plugins = new Map<string, PeripheralPlugin>();

  /** Register a peripheral plugin */
  register(plugin: PeripheralPlugin): void {
    this.plugins.set(plugin.id, plugin);
  }

  /** Get a peripheral by ID */
  get(id: string): PeripheralPlugin | undefined {
    return this.plugins.get(id);
  }

  /** Get all peripherals compatible with a given machine */
  getForMachine(machineId: string): PeripheralPlugin[] {
    const result: PeripheralPlugin[] = [];
    for (const plugin of this.plugins.values()) {
      if (plugin.compatibleMachines.includes(machineId)) {
        result.push(plugin);
      }
    }
    // Sort by category then name for consistent UI ordering
    return result.sort((a, b) => {
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      return a.name.localeCompare(b.name);
    });
  }

  /** Get all peripherals, optionally filtered by category */
  getAll(category?: PeripheralCategory): PeripheralPlugin[] {
    const result: PeripheralPlugin[] = [];
    for (const plugin of this.plugins.values()) {
      if (!category || plugin.category === category) {
        result.push(plugin);
      }
    }
    return result;
  }

  /** Check if a peripheral ID exists */
  has(id: string): boolean {
    return this.plugins.has(id);
  }
}

/** Singleton peripheral registry */
export const peripheralRegistry = new PeripheralRegistry();
