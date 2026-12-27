import type { BusComponent, Bus, DisplayCapable, InterruptLine } from "@/tools/ide/lib/types/emulator";
import { isDisplayCapable } from "@/tools/ide/lib/types/emulator";

export class SystemBus implements Bus {
  private components: BusComponent[] = [];
  private componentMap = new Map<string, BusComponent>();

  onWrite: ((address: number, value: number) => void) | null = null;
  onRead: ((address: number, value: number) => void) | null = null;
  /**
   * Told when a hook throws. The read or the write goes on regardless, which
   * is why the hook is caught; this is how the failure is heard of at all.
   */
  onHookError: ((kind: "read" | "write", error: unknown) => void) | null = null;
  /** When true, readByte() triggers onRead hooks (for read watchpoints). */
  readHooksActive = false;

  // Cached component lists for hot-path iteration
  private tickables: { tick(tStates: number): void }[] = [];
  private irqSources: { interruptRequest(): boolean }[] = [];
  /** The chips wired to one of the CPU's named inputs, by the input. */
  private lineSources = new Map<InterruptLine, { interruptRequest(): boolean }[]>();
  private nmiSources: { nmiRequest(): boolean }[] = [];
  private prevNmi = false; // For edge detection — real NMI is edge-triggered
  private displayComponent: (BusComponent & DisplayCapable) | null = null;

  // Flat address→component-index lookup tables (0xFF = no owner)
  private readTable = new Uint8Array(65536).fill(0xff);
  private writeTable = new Uint8Array(65536).fill(0xff);

  // I/O port→component-index lookup tables (0xFF = no owner)
  private ioReadTable = new Uint8Array(256).fill(0xff);
  private ioWriteTable = new Uint8Array(256).fill(0xff);
  // Components with ioRead/ioWrite but no declared ioPortRange (linear fallback)
  private ioReadFallback: BusComponent[] = [];
  private ioWriteFallback: BusComponent[] = [];

  addComponent(component: BusComponent): void {
    this.components.push(component);
    this.componentMap.set(component.id, component);
    this.rebuildCaches();
  }

  removeComponent(id: string): void {
    this.components = this.components.filter((c) => c.id !== id);
    this.componentMap.delete(id);
    this.rebuildCaches();
  }

  private rebuildCaches(): void {
    this.tickables = [];
    this.irqSources = [];
    this.lineSources.clear();
    this.nmiSources = [];
    this.displayComponent = null;
    for (const c of this.components) {
      if (c.tick) this.tickables.push(c as { tick(tStates: number): void });
      // A chip wired to one of the CPU's other inputs asks there, and not at INT.
      if (c.interruptRequest && c.interruptLine) this.lineSources.set(c.interruptLine, [...(this.lineSources.get(c.interruptLine) ?? []), c as { interruptRequest(): boolean }]);
      else if (c.interruptRequest) this.irqSources.push(c as { interruptRequest(): boolean });
      if (c.nmiRequest) this.nmiSources.push(c as { nmiRequest(): boolean });
      if (isDisplayCapable(c)) {
        this.displayComponent = c;
      }
    }

    // Build flat address→component-index lookup tables
    this.readTable.fill(0xff);
    this.writeTable.fill(0xff);
    // Reverse iteration so lower-index (higher-priority) components overwrite
    for (let ci = this.components.length - 1; ci >= 0; ci--) {
      const c = this.components[ci];
      if (c.start === undefined || c.size === undefined) continue;
      for (const start of [Number(c.start), ...(c.mirrors ?? [])]) {
        const end = Math.min(start + Number(c.size), 65536);
        if (this.components[ci].read) {
          for (let addr = start; addr < end; addr++) this.readTable[addr] = ci;
        }
        if (this.components[ci].write) {
          for (let addr = start; addr < end; addr++) this.writeTable[addr] = ci;
        }
      }
    }

    // Build I/O port lookup tables
    this.ioReadTable.fill(0xff);
    this.ioWriteTable.fill(0xff);
    this.ioReadFallback = [];
    this.ioWriteFallback = [];
    for (let ci = this.components.length - 1; ci >= 0; ci--) {
      const c = this.components[ci];
      if (c.ioPortRange) {
        const { start, end } = c.ioPortRange;
        if (c.ioRead) {
          for (let port = start; port <= end; port++) this.ioReadTable[port] = ci;
        }
        if (c.ioWrite) {
          for (let port = start; port <= end; port++) this.ioWriteTable[port] = ci;
        }
      } else {
        if (c.ioRead) this.ioReadFallback.push(c);
        if (c.ioWrite) this.ioWriteFallback.push(c);
      }
    }
  }

  readByte(address: number): number {
    address = address & 0xffff;
    const ci = this.readTable[address];
    if (ci !== 0xff) {
      let value = this.components[ci].read!(address);
      // Fallback: the mapped component declined this address, so try the ones behind it.
      // writeByte has always done this; without the matching read path a component that
      // shares a range with a lower-indexed one can be written but never read back.
      if (value === undefined) value = this.readFallback(address, ci);
      if (value !== undefined) {
        const byte = value & 0xff;
        if (this.readHooksActive && this.onRead) {
          // A hook must not break the read; what it threw goes to whoever asked to hear.
          try { this.onRead(address, byte); } catch (e) { this.onHookError?.("read", e); }
        }
        return byte;
      }
    }
    return 0xff; // open bus
  }

  private readFallback(address: number, from: number): number | undefined {
    for (let i = from + 1; i < this.components.length; i++) {
      const c = this.components[i];
      if (!c.read) continue;
      const value = c.read(address);
      if (value !== undefined) return value;
    }
    return undefined;
  }

  /**
   * Read as a debugger looks at memory: no onRead hook, so no watchpoint,
   * and by a chip's `peek` where it has one, so nothing in it changes. It
   * used to go by the chip's `read`, which on some registers drops a flag or
   * takes a byte: a saved state reads all of memory, and took them all.
   */
  readByteRaw(address: number): number {
    address = address & 0xffff;
    const ci = this.readTable[address];
    if (ci !== 0xff) {
      const first = this.components[ci];
      let value = first.peek ? first.peek(address) : first.read!(address);
      for (let i = ci + 1; value === undefined && i < this.components.length; i++) {
        const c = this.components[i];
        value = c.peek ? c.peek(address) : c.read?.(address);
      }
      if (value !== undefined) return value & 0xff;
    }
    return 0xff; // open bus
  }

  writeByte(address: number, value: number): void {
    address = address & 0xffff;
    value = value & 0xff;
    if (this.onWrite) {
      // A hook must not break the write; what it threw goes to whoever asked to hear.
      try { this.onWrite(address, value); } catch (e) { this.onHookError?.("write", e); }
    }
    const ci = this.writeTable[address];
    if (ci !== 0xff) {
      if (this.components[ci].write!(address, value)) return;
      // Fallback: component returned false (e.g. KeyboardMatrix), try remaining components
      for (let i = ci + 1; i < this.components.length; i++) {
        const c = this.components[i];
        if (c.write && c.write(address, value)) return;
      }
    }
  }

  /** Read 16-bit word, little-endian (Intel/Zilog convention). */
  readWord(address: number): number {
    const lo = this.readByte(address);
    const hi = this.readByte(address + 1);
    return (hi << 8) | lo;
  }

  /** Write 16-bit word, little-endian (Intel/Zilog convention). */
  writeWord(address: number, value: number): void {
    this.writeByte(address, value & 0xff);
    this.writeByte(address + 1, (value >> 8) & 0xff);
  }

  ioRead(port: number): number {
    port = port & 0xff;
    const ci = this.ioReadTable[port];
    if (ci !== 0xff) {
      const value = this.components[ci].ioRead!(port);
      if (value !== undefined) return value & 0xff;
    }
    // Fallback: scan components without declared ioPortRange
    for (const c of this.ioReadFallback) {
      const value = c.ioRead!(port);
      if (value !== undefined) return value & 0xff;
    }
    return 0xff;
  }

  /** A port, as a debugger looks at it: by a chip's `ioPeek` where it has one. */
  ioReadRaw(port: number): number {
    port = port & 0xff;
    const ci = this.ioReadTable[port];
    const declared = ci !== 0xff ? [this.components[ci]] : [];
    for (const c of [...declared, ...this.ioReadFallback]) {
      const value = c.ioPeek ? c.ioPeek(port) : c.ioRead!(port);
      if (value !== undefined) return value & 0xff;
    }
    return 0xff;
  }

  ioWrite(port: number, value: number): void {
    port = port & 0xff;
    value = value & 0xff;
    const ci = this.ioWriteTable[port];
    if (ci !== 0xff) {
      if (this.components[ci].ioWrite!(port, value)) return;
    }
    // Fallback: scan components without declared ioPortRange
    for (const c of this.ioWriteFallback) {
      if (c.ioWrite!(port, value)) return;
    }
  }

  getComponent(id: string): BusComponent | undefined {
    return this.componentMap.get(id);
  }

  getComponents(): readonly BusComponent[] {
    return this.components;
  }

  getDisplayComponent(): (BusComponent & DisplayCapable) | null {
    return this.displayComponent;
  }

  tick(tStates: number): void {
    const arr = this.tickables;
    for (let i = 0; i < arr.length; i++) {
      arr[i].tick(tStates);
    }
  }

  checkInterrupts(): boolean {
    const arr = this.irqSources;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].interruptRequest()) return true;
    }
    return false;
  }

  checkInterruptLine(line: InterruptLine): boolean {
    const arr = this.lineSources.get(line);
    if (arr === undefined) return false;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].interruptRequest()) return true;
    }
    return false;
  }

  checkNmi(): boolean {
    const arr = this.nmiSources;
    let current = false;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].nmiRequest()) { current = true; break; }
    }
    // Edge-triggered: only fire on rising edge (low→high transition)
    const edge = current && !this.prevNmi;
    this.prevNmi = current;
    return edge;
  }

  reset(): void {
    for (const component of this.components) {
      component.reset();
    }
    // The NMI line is edge-triggered, so the latch is part of the bus's own state. Leaving
    // it set across a reset means a source still asserting NMI never produces a rising
    // edge again, and the machine ignores NMI permanently.
    this.prevNmi = false;
  }
}
