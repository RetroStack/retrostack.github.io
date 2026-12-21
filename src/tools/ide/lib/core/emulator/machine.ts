import type { MachineConfig, RomSource } from "@/tools/ide/lib/types/machine-config";
import type { CpuComponent, BusComponent } from "@/tools/ide/lib/types/emulator";
import { isRomLoadable } from "@/tools/ide/lib/types/emulator";
import { SystemBus } from "./bus";
import { PeripheralBus } from "./peripheral-bus";
import { ComponentRegistry, defaultRegistry } from "./registry";
import { parseNum } from "@/tools/ide/lib/parse-num";

export class Machine {
  readonly config: MachineConfig;
  readonly bus: SystemBus;
  readonly peripheralBus: PeripheralBus;
  private cpu: CpuComponent | null = null;
  private totalCycles = 0;

  constructor(config: MachineConfig, registry?: ComponentRegistry) {
    this.config = config;
    this.bus = new SystemBus();
    this.peripheralBus = new PeripheralBus();
    const reg = registry ?? defaultRegistry;

    for (const compConfig of config.components) {
      const component = reg.create(compConfig.type, compConfig.id, compConfig.config);
      this.bus.addComponent(component);

      // Detect CPU component by checking for step method
      if ("step" in component && typeof (component as CpuComponent).step === "function") {
        this.cpu = component as CpuComponent;
      }
    }

    // If no CPU found in components, create one from config.cpu. Every CPU plugin registers
    // its component as `${cpu}-cpu`, so the config field is the registry key.
    if (!this.cpu && config.cpu) {
      const cpuType = `${config.cpu}-cpu`;
      if (!reg.has(cpuType)) {
        throw new Error(`No CPU component registered for "${config.cpu}" (expected "${cpuType}")`);
      }
      const cpuComp = reg.create(cpuType, "cpu", {});
      this.bus.addComponent(cpuComp);
      this.cpu = cpuComp as CpuComponent;
    }

    // Wire CPU to the actual bus
    if (this.cpu) {
      this.cpu.setBus(this.bus);
    }

    // Second-phase init, once everything is addressable by id.
    for (const component of this.bus.getComponents()) {
      component.attach?.(this.bus);
    }

    // Scan components for peripheral ports
    this.peripheralBus.scanComponents(this.bus.getComponents());

    // Apply default port connections from config
    if (config.connections) {
      for (const conn of config.connections) {
        this.peripheralBus.connect(conn.portA, conn.portB);
      }
    }
  }

  getCpu(): CpuComponent {
    if (!this.cpu) {
      throw new Error(`No CPU component found in machine "${this.config.id}"`);
    }
    return this.cpu;
  }

  getComponent(id: string): BusComponent | undefined {
    return this.bus.getComponent(id);
  }

  /**
   * Load ROM data from config's rom sources, then apply initMemory patches.
   * @param fileResolver Optional callback to resolve file-based ROMs (for Node.js/test contexts).
   *   Called with the rom `file` path, should return the ROM data or null.
   */
  loadRoms(fileResolver?: (file: string) => Uint8Array | null): string[] {
    const missing: string[] = [];
    for (const rom of this.config.roms) {
      if (rom.base64) {
        this.loadRomBase64(rom.componentId, rom.base64);
      } else if (rom.file && fileResolver) {
        const data = fileResolver(rom.file);
        if (data) {
          this.loadRomBuffer(rom.componentId, data);
        } else if (!rom.optional) {
          missing.push(rom.componentId);
        }
      } else if (!rom.optional) {
        missing.push(rom.componentId);
      }
    }
    // Apply initial memory values (e.g. interrupt handler stubs)
    this.applyInitMemory();
    return missing;
  }

  /** Load ROM data into a specific component from BASE64 */
  loadRomBase64(componentId: string, base64: string): void {
    const component = this.bus.getComponent(componentId);
    if (!component) {
      throw new Error(`ROM component "${componentId}" not found`);
    }
    if (isRomLoadable(component)) {
      component.loadFromBase64(base64);
    }
  }

  /** Load ROM data into a specific component from buffer */
  loadRomBuffer(componentId: string, buffer: Uint8Array): void {
    const component = this.bus.getComponent(componentId);
    if (!component) {
      throw new Error(`ROM component "${componentId}" not found`);
    }
    if (isRomLoadable(component)) {
      component.loadFromBuffer(buffer);
    }
  }

  /** Load assembled program at the configured address */
  loadProgram(binary: Uint8Array): void {
    const loadAddr = parseNum(this.config.programLoad.address);
    for (let i = 0; i < binary.length; i++) {
      this.bus.writeByte(loadAddr + i, binary[i]);
    }

    // Set reset vector for 6502/6800 systems
    if (this.config.programLoad.resetVector) {
      const resetVec = parseNum(this.config.programLoad.resetVector);
      if (this.config.cpu === "m6800") {
        // 6800: big-endian vectors (high byte at lower address)
        this.bus.writeByte(resetVec, (loadAddr >> 8) & 0xff);
        this.bus.writeByte(resetVec + 1, loadAddr & 0xff);
      } else {
        // 6502 and others: little-endian vectors
        this.bus.writeByte(resetVec, loadAddr & 0xff);
        this.bus.writeByte(resetVec + 1, (loadAddr >> 8) & 0xff);
      }
    }
  }

  /** Execute one instruction, return T-states */
  step(): number {
    const cpu = this.getCpu();
    const cycles = cpu.step();
    this.bus.tick(cycles);
    this.totalCycles += cycles;

    // Handle interrupts — check INT first, then fall back to NMI on halt
    const intCycles = cpu.handleInterrupts();
    if (intCycles > 0) {
      this.bus.tick(intCycles);
      this.totalCycles += intCycles;
    } else if (cpu.halted && this.config.haltTriggersNmi && cpu.triggerNmi) {
      const nmiCycles = cpu.triggerNmi();
      this.bus.tick(nmiCycles);
      this.totalCycles += nmiCycles;
      return cycles + intCycles + nmiCycles;
    }

    return cycles + intCycles;
  }

  /** Run for a given number of cycles (one frame) */
  runFrame(maxCycles: number): number {
    let cyclesRun = 0;
    const cpu = this.getCpu();
    while (cyclesRun < maxCycles && !cpu.halted) {
      cyclesRun += this.step();
    }
    return cyclesRun;
  }

  /** Reset the entire machine */
  reset(): void {
    this.bus.reset();
    this.totalCycles = 0;
    // Re-apply initMemory after reset (RAM was cleared)
    this.applyInitMemory();
  }

  /** Write initMemory patches to bus (e.g. interrupt handler stubs) */
  private applyInitMemory(): void {
    if (!this.config.initMemory) return;
    for (const patch of this.config.initMemory) {
      const addr = parseNum(patch.address);
      for (let i = 0; i < patch.data.length; i++) {
        this.bus.writeByte(addr + i, patch.data[i]);
      }
    }
  }

  getTotalCycles(): number {
    return this.totalCycles;
  }

  /** For a saved state being put back: the count it was saved with. */
  setTotalCycles(cycles: number): void {
    this.totalCycles = cycles;
  }

  addCycles(n: number): void {
    this.totalCycles += n;
  }

  /** Get list of ROMs that still need loading */
  getMissingRoms(): RomSource[] {
    return this.config.roms.filter((rom) => {
      if (rom.optional) return false;
      if (rom.base64) return false;
      const component = this.bus.getComponent(rom.componentId);
      if (component && isRomLoadable(component)) {
        return !component.isLoaded();
      }
      return true;
    });
  }
}
