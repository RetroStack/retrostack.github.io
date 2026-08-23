import { SystemBus } from "@/tools/ide/lib/core/emulator/bus";
import { GenericRAM } from "@/tools/ide/lib/core/emulator/components/generic/ram";
import { GenericROM } from "@/tools/ide/lib/core/emulator/components/generic/rom";

describe("SystemBus", () => {
  let bus: SystemBus;

  beforeEach(() => {
    bus = new SystemBus();
  });

  it("returns 0xFF for unaddressed reads (open bus)", () => {
    expect(bus.readByte(0x0000)).toBe(0xff);
    expect(bus.readByte(0xffff)).toBe(0xff);
  });

  it("dispatches reads to the correct component", () => {
    const ram = new GenericRAM("ram", { start: 0x4000, size: 0x100 });
    bus.addComponent(ram);
    ram.loadData(new Uint8Array([0x42]), 0);
    expect(bus.readByte(0x4000)).toBe(0x42);
    expect(bus.readByte(0x3fff)).toBe(0xff); // outside RAM
  });

  it("dispatches writes to the correct component", () => {
    const ram = new GenericRAM("ram", { start: 0x0000, size: 0x100 });
    bus.addComponent(ram);
    bus.writeByte(0x0010, 0xab);
    expect(bus.readByte(0x0010)).toBe(0xab);
  });

  it("reads and writes 16-bit words little-endian", () => {
    const ram = new GenericRAM("ram", { start: 0x0000, size: 0x100 });
    bus.addComponent(ram);
    bus.writeWord(0x0020, 0x1234);
    expect(bus.readByte(0x0020)).toBe(0x34); // low byte
    expect(bus.readByte(0x0021)).toBe(0x12); // high byte
    expect(bus.readWord(0x0020)).toBe(0x1234);
  });

  it("masks address to 16 bits", () => {
    const ram = new GenericRAM("ram", { start: 0x0000, size: 0x100 });
    bus.addComponent(ram);
    bus.writeByte(0x10050, 0x77); // should wrap to 0x0050
    expect(bus.readByte(0x0050)).toBe(0x77);
  });

  it("masks values to 8 bits", () => {
    const ram = new GenericRAM("ram", { start: 0x0000, size: 0x100 });
    bus.addComponent(ram);
    bus.writeByte(0x0000, 0x1ff);
    expect(bus.readByte(0x0000)).toBe(0xff);
  });

  it("first component wins on overlapping reads", () => {
    const rom = new GenericROM("rom", { start: 0x0000, size: 0x100 });
    const ram = new GenericRAM("ram", { start: 0x0000, size: 0x100 });
    rom.loadFromBuffer(new Uint8Array([0xaa]));
    ram.loadData(new Uint8Array([0xbb]), 0);
    bus.addComponent(rom);
    bus.addComponent(ram);
    expect(bus.readByte(0x0000)).toBe(0xaa); // ROM wins (added first)
  });

  it("dispatches I/O reads and writes", () => {
    let lastPort = -1;
    let lastValue = -1;
    const ioDevice = {
      id: "io",
      type: "test-io",
      ioRead(port: number) {
        if (port === 0x10) return 0x42;
        return undefined;
      },
      ioWrite(port: number, value: number) {
        if (port === 0x10) {
          lastPort = port;
          lastValue = value;
          return true;
        }
        return false;
      },
      reset() {},
      getState() { return {}; },
    };
    bus.addComponent(ioDevice);
    expect(bus.ioRead(0x10)).toBe(0x42);
    expect(bus.ioRead(0x20)).toBe(0xff); // unhandled
    bus.ioWrite(0x10, 0x99);
    expect(lastPort).toBe(0x10);
    expect(lastValue).toBe(0x99);
  });

  it("can get and remove components", () => {
    const ram = new GenericRAM("ram1", { start: 0x0000, size: 0x100 });
    bus.addComponent(ram);
    expect(bus.getComponent("ram1")).toBe(ram);
    expect(bus.getComponents()).toHaveLength(1);
    bus.removeComponent("ram1");
    expect(bus.getComponent("ram1")).toBeUndefined();
    expect(bus.getComponents()).toHaveLength(0);
  });

  it("ticks all timing-sensitive components", () => {
    let tickedStates = 0;
    const component = {
      id: "ticker",
      type: "test",
      reset() {},
      getState() { return {}; },
      tick(t: number) { tickedStates += t; },
    };
    bus.addComponent(component);
    bus.tick(4);
    bus.tick(7);
    expect(tickedStates).toBe(11);
  });

  it("checks interrupt and NMI requests", () => {
    const noInt = {
      id: "no-int",
      type: "test",
      reset() {},
      getState() { return {}; },
    };
    bus.addComponent(noInt);
    expect(bus.checkInterrupts()).toBe(false);
    expect(bus.checkNmi()).toBe(false);

    const intDevice = {
      id: "int-dev",
      type: "test",
      reset() {},
      getState() { return {}; },
      interruptRequest() { return true; },
    };
    bus.addComponent(intDevice);
    expect(bus.checkInterrupts()).toBe(true);
  });

  it("resets all components", () => {
    const ram = new GenericRAM("ram", { start: 0x0000, size: 0x10 });
    bus.addComponent(ram);
    bus.writeByte(0x0000, 0x42);
    expect(bus.readByte(0x0000)).toBe(0x42);
    bus.reset();
    expect(bus.readByte(0x0000)).toBe(0x00);
  });
});

describe("SystemBus hooks", () => {
  function ramBus() {
    const bus = new SystemBus();
    bus.addComponent(new GenericRAM("ram", { start: 0x0000, size: 0x100 }));
    return bus;
  }

  it("reports every write to the write hook, with the value being written", () => {
    const bus = ramBus();
    const seen: [number, number][] = [];
    bus.onWrite = (address, value) => seen.push([address, value]);

    bus.writeByte(0x0010, 0xab);
    bus.writeWord(0x0020, 0x1234);

    expect(seen).toEqual([[0x0010, 0xab], [0x0020, 0x34], [0x0021, 0x12]]);
  });

  it("does not let a throwing hook break the write", () => {
    // The hooks run user-supplied expressions (watchpoints, execution logging). One of them
    // throwing must not take the machine down mid-instruction.
    const bus = ramBus();
    bus.onWrite = () => { throw new Error("boom"); };
    expect(() => bus.writeByte(0x0010, 0x42)).not.toThrow();
    expect(bus.readByte(0x0010)).toBe(0x42);
  });

  it("only fires the read hook while read hooks are active", () => {
    // Read hooks cost a call on every instruction fetch, so they are gated by a flag rather
    // than by the callback being set.
    const bus = ramBus();
    const seen: number[] = [];
    bus.onRead = (address) => seen.push(address);

    bus.readByte(0x0010);
    expect(seen).toEqual([]);

    bus.readHooksActive = true;
    bus.readByte(0x0010);
    expect(seen).toEqual([0x0010]);
  });

  it("keeps readByteRaw out of the read hook entirely", () => {
    // The write hook captures the previous value with readByteRaw; if that fired read
    // watchpoints, every write to a watched address would report a spurious read.
    const bus = ramBus();
    const seen: number[] = [];
    bus.onRead = (address) => seen.push(address);
    bus.readHooksActive = true;

    expect(bus.readByteRaw(0x0010)).toBe(0x00);
    expect(seen).toEqual([]);
  });

  it("does not let a throwing read hook break the read", () => {
    const bus = ramBus();
    bus.onRead = () => { throw new Error("boom"); };
    bus.readHooksActive = true;
    bus.writeByte(0x0010, 0x42);
    expect(bus.readByte(0x0010)).toBe(0x42);
  });
});

describe("SystemBus I/O ports", () => {
  const portDevice = (id: string, range: { start: number; end: number } | undefined) => {
    const writes: [number, number][] = [];
    return {
      writes,
      component: {
        id,
        type: "test",
        ioPortRange: range,
        ioRead: (port: number) => (port === 0x40 ? 0xaa : undefined),
        ioWrite: (port: number, value: number) => {
          if (port !== 0x40) return false;
          writes.push([port, value]);
          return true;
        },
        reset() {},
        getState() { return {}; },
      },
    };
  };

  it("routes a declared port range through the lookup table", () => {
    const bus = new SystemBus();
    const dev = portDevice("io", { start: 0x40, end: 0x4f });
    bus.addComponent(dev.component);

    expect(bus.ioRead(0x40)).toBe(0xaa);
    bus.ioWrite(0x40, 0x99);
    expect(dev.writes).toEqual([[0x40, 0x99]]);
  });

  it("scans components with no declared range", () => {
    // A component that does not say which ports it owns is still asked, so the two styles
    // can coexist in one machine.
    const bus = new SystemBus();
    const dev = portDevice("io", undefined);
    bus.addComponent(dev.component);

    expect(bus.ioRead(0x40)).toBe(0xaa);
    bus.ioWrite(0x40, 0x77);
    expect(dev.writes).toEqual([[0x40, 0x77]]);
  });

  it("reads open bus from a port nobody owns", () => {
    expect(new SystemBus().ioRead(0x40)).toBe(0xff);
  });

  it("masks the port to 8 bits", () => {
    const bus = new SystemBus();
    bus.addComponent(portDevice("io", { start: 0x40, end: 0x40 }).component);
    expect(bus.ioRead(0x140)).toBe(0xaa);
  });
});

describe("SystemBus component churn", () => {
  it("rebuilds the address map when a component is removed", () => {
    // The lookup tables are flat arrays built once per change; a stale entry would leave a
    // removed component still answering, or point at the wrong index after the shift.
    const bus = new SystemBus();
    const front = new GenericRAM("front", { start: 0x0000, size: 0x100 });
    const behind = new GenericRAM("behind", { start: 0x0000, size: 0x100 });
    bus.addComponent(front);
    bus.addComponent(behind);
    front.loadData(new Uint8Array([0xa5]), 0);
    behind.loadData(new Uint8Array([0x42]), 0);

    expect(bus.readByte(0x0000)).toBe(0xa5); // lowest index wins

    bus.removeComponent("front");
    expect(bus.readByte(0x0000)).toBe(0x42); // the one behind it takes over
  });

  it("stops ticking a component once it is removed", () => {
    const bus = new SystemBus();
    let ticks = 0;
    bus.addComponent({
      id: "clock", type: "test",
      tick() { ticks++; },
      reset() {}, getState() { return {}; },
    });
    bus.tick(1);
    expect(ticks).toBe(1);

    bus.removeComponent("clock");
    bus.tick(1);
    expect(ticks).toBe(1);
  });
});

describe("SystemBus NMI edge detection", () => {
  /** A device holding the NMI line, whose own reset() does not release it — the case that
   *  matters, since an external source is under no obligation to drop NMI when the CPU
   *  is reset. */
  function nmiSource() {
    const device = {
      id: "nmi-dev",
      type: "test",
      asserted: false,
      reset() {},
      getState() { return {}; },
      nmiRequest() { return device.asserted; },
    };
    return device;
  }

  it("fires once per rising edge, not once per poll", () => {
    const bus = new SystemBus();
    const dev = nmiSource();
    bus.addComponent(dev);

    expect(bus.checkNmi()).toBe(false);
    dev.asserted = true;
    expect(bus.checkNmi()).toBe(true);
    // Still asserted: no new edge, so no second interrupt.
    expect(bus.checkNmi()).toBe(false);
    expect(bus.checkNmi()).toBe(false);
  });

  it("fires again after the line is released and re-asserted", () => {
    const bus = new SystemBus();
    const dev = nmiSource();
    bus.addComponent(dev);

    dev.asserted = true;
    expect(bus.checkNmi()).toBe(true);
    dev.asserted = false;
    expect(bus.checkNmi()).toBe(false);
    dev.asserted = true;
    expect(bus.checkNmi()).toBe(true);
  });

  it("re-arms the edge on reset while the line is still asserted", () => {
    // reset() iterated the components but left prevNmi set, so a machine reset taken with
    // NMI still asserted swallowed the line permanently: the source never releases it, so
    // no rising edge is ever seen again and NMI is dead for the rest of the session.
    const bus = new SystemBus();
    const dev = nmiSource();
    bus.addComponent(dev);

    dev.asserted = true;
    expect(bus.checkNmi()).toBe(true);
    expect(bus.checkNmi()).toBe(false); // latched

    bus.reset();
    expect(bus.checkNmi()).toBe(true); // reset clears the latch; the line is still low
    expect(bus.checkNmi()).toBe(false);
  });
});
