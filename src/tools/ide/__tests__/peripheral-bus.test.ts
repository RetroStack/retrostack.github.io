import { PeripheralBus } from "@/tools/ide/lib/core/emulator/peripheral-bus";
import { Trs80UART } from "@/tools/ide/lib/core/emulator/components/trs80/trs80-uart";
import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import type {
  PeripheralPort,
  AnyPortHandler,
  SerialPortHandler,
  ParallelPortHandler,
  PortProvider,
} from "@/tools/ide/lib/types/peripheral-port";
import { makePortKey, parsePortKey, isPortProvider } from "@/tools/ide/lib/types/peripheral-port";

// ---------------------------------------------------------------------------
// Helper: mock serial component
// ---------------------------------------------------------------------------

class MockSerialDevice implements BusComponent, PortProvider {
  readonly id: string;
  readonly type = "mock-serial";
  received: number[] = [];

  constructor(id: string) {
    this.id = id;
  }

  reset() { this.received = []; }
  getState() { return {}; }

  getPorts(): PeripheralPort[] {
    return [{
      id: "serial-0",
      label: "Mock Serial",
      type: "serial",
      direction: "bidirectional",
      componentId: this.id,
    }];
  }

  getPortHandler(portId: string): AnyPortHandler | null {
    if (portId !== "serial-0") return null;
    const self = this;
    return {
      send(_byte: number) { /* buffered internally */ },
      receive(byte: number) { self.received.push(byte); },
    } satisfies SerialPortHandler;
  }
}

// ---------------------------------------------------------------------------
// Helper: mock parallel component
// ---------------------------------------------------------------------------

class MockParallelDevice implements BusComponent, PortProvider {
  readonly id: string;
  readonly type = "mock-parallel";
  receivedData: number[] = [];
  controlLines = new Map<string, boolean>();

  constructor(id: string) {
    this.id = id;
  }

  reset() { this.receivedData = []; this.controlLines.clear(); }
  getState() { return {}; }

  getPorts(): PeripheralPort[] {
    return [{
      id: "parallel-0",
      label: "Mock Parallel",
      type: "parallel",
      direction: "bidirectional",
      componentId: this.id,
    }];
  }

  getPortHandler(portId: string): AnyPortHandler | null {
    if (portId !== "parallel-0") return null;
    const self = this;
    return {
      sendData(_data: number) {},
      receiveData(data: number) { self.receivedData.push(data); },
      setControl(line: string, value: boolean) { self.controlLines.set(line, value); },
      getStatus(line: string) { return self.controlLines.get(line) ?? false; },
    } satisfies ParallelPortHandler;
  }
}

// ---------------------------------------------------------------------------
// Helper: plain component without ports
// ---------------------------------------------------------------------------

class PlainComponent implements BusComponent {
  readonly id: string;
  readonly type = "plain";
  constructor(id: string) { this.id = id; }
  reset() {}
  getState() { return {}; }
}

// ---------------------------------------------------------------------------
// Utility function tests
// ---------------------------------------------------------------------------

describe("peripheral-port utilities", () => {
  it("makePortKey creates componentId:portId format", () => {
    expect(makePortKey("uart", "serial-0")).toBe("uart:serial-0");
  });

  it("parsePortKey splits correctly", () => {
    expect(parsePortKey("uart:serial-0")).toEqual({ componentId: "uart", portId: "serial-0" });
  });

  it("isPortProvider detects PortProvider", () => {
    expect(isPortProvider(new MockSerialDevice("a"))).toBe(true);
    expect(isPortProvider(new PlainComponent("b"))).toBe(false);
    expect(isPortProvider(null)).toBe(false);
    expect(isPortProvider(42)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// PeripheralBus core
// ---------------------------------------------------------------------------

describe("PeripheralBus", () => {
  it("scanComponents discovers ports from PortProvider components", () => {
    const bus = new PeripheralBus();
    const deviceA = new MockSerialDevice("device-a");
    const deviceB = new MockSerialDevice("device-b");
    const plain = new PlainComponent("plain");

    bus.scanComponents([deviceA, deviceB, plain]);

    const ports = bus.getAvailablePorts();
    expect(ports).toHaveLength(2);
    expect(ports.map((p) => p.componentId).sort()).toEqual(["device-a", "device-b"]);
  });

  it("getAvailablePorts filters by type", () => {
    const bus = new PeripheralBus();
    const serial = new MockSerialDevice("s1");
    const parallel = new MockParallelDevice("p1");

    bus.scanComponents([serial, parallel]);

    expect(bus.getAvailablePorts("serial")).toHaveLength(1);
    expect(bus.getAvailablePorts("parallel")).toHaveLength(1);
    expect(bus.getAvailablePorts("audio")).toHaveLength(0);
  });

  it("connect links two serial ports", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);

    const ok = bus.connect("a:serial-0", "b:serial-0");
    expect(ok).toBe(true);
    expect(bus.getConnection("a:serial-0")).toBe("b:serial-0");
    expect(bus.getConnection("b:serial-0")).toBe("a:serial-0");
  });

  it("connect rejects incompatible types", () => {
    const bus = new PeripheralBus();
    const serial = new MockSerialDevice("s");
    const parallel = new MockParallelDevice("p");
    bus.scanComponents([serial, parallel]);

    const ok = bus.connect("s:serial-0", "p:parallel-0");
    expect(ok).toBe(false);
  });

  it("connect rejects unknown ports", () => {
    const bus = new PeripheralBus();
    expect(bus.connect("nonexistent:port", "also:missing")).toBe(false);
  });

  it("disconnect clears the connection", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);

    bus.connect("a:serial-0", "b:serial-0");
    bus.disconnect("a:serial-0");
    expect(bus.getConnection("a:serial-0")).toBeNull();
    expect(bus.getConnection("b:serial-0")).toBeNull();
  });

  it("getConnections returns deduplicated pairs", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);

    bus.connect("a:serial-0", "b:serial-0");
    const conns = bus.getConnections();
    expect(conns).toHaveLength(1);
  });

  it("connect disconnects existing connection first", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    const c = new MockSerialDevice("c");
    bus.scanComponents([a, b, c]);

    bus.connect("a:serial-0", "b:serial-0");
    bus.connect("a:serial-0", "c:serial-0"); // disconnects a↔b first
    expect(bus.getConnection("a:serial-0")).toBe("c:serial-0");
    expect(bus.getConnection("b:serial-0")).toBeNull(); // b is now free
  });
});

// ---------------------------------------------------------------------------
// Data routing
// ---------------------------------------------------------------------------

describe("PeripheralBus serial data routing", () => {
  it("send on port A delivers to port B's receive", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);
    bus.connect("a:serial-0", "b:serial-0");

    // Get the wrapped handler for A and call send
    const handlerA = bus.getHandler("a:serial-0") as SerialPortHandler;
    handlerA.send(0x42);
    expect(b.received).toEqual([0x42]);
  });

  it("send on port B delivers to port A's receive", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);
    bus.connect("a:serial-0", "b:serial-0");

    const handlerB = bus.getHandler("b:serial-0") as SerialPortHandler;
    handlerB.send(0x43);
    expect(a.received).toEqual([0x43]);
  });

  it("bidirectional data flow works", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);
    bus.connect("a:serial-0", "b:serial-0");

    const handlerA = bus.getHandler("a:serial-0") as SerialPortHandler;
    const handlerB = bus.getHandler("b:serial-0") as SerialPortHandler;
    handlerA.send(0x01);
    handlerB.send(0x02);
    handlerA.send(0x03);

    expect(b.received).toEqual([0x01, 0x03]);
    expect(a.received).toEqual([0x02]);
  });

  it("disconnect stops routing", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    const b = new MockSerialDevice("b");
    bus.scanComponents([a, b]);
    bus.connect("a:serial-0", "b:serial-0");

    const handlerA = bus.getHandler("a:serial-0") as SerialPortHandler;
    handlerA.send(0x01);
    expect(b.received).toEqual([0x01]);

    bus.disconnect("a:serial-0");

    // After disconnect, get fresh handler — it's the original (unwrapped)
    const handlerA2 = bus.getHandler("a:serial-0") as SerialPortHandler;
    handlerA2.send(0x02);
    // b should NOT receive this
    expect(b.received).toEqual([0x01]);
  });
});

// ---------------------------------------------------------------------------
// Parallel data routing
// ---------------------------------------------------------------------------

describe("PeripheralBus parallel data routing", () => {
  it("sendData on A delivers to B's receiveData", () => {
    const bus = new PeripheralBus();
    const a = new MockParallelDevice("a");
    const b = new MockParallelDevice("b");
    bus.scanComponents([a, b]);
    bus.connect("a:parallel-0", "b:parallel-0");

    const handlerA = bus.getHandler("a:parallel-0") as ParallelPortHandler;
    handlerA.sendData(0xff);
    expect(b.receivedData).toEqual([0xff]);
  });
});

// ---------------------------------------------------------------------------
// External (virtual) ports
// ---------------------------------------------------------------------------

describe("PeripheralBus external ports", () => {
  it("registerExternalPort adds a virtual port", () => {
    const bus = new PeripheralBus();
    const received: number[] = [];
    bus.registerExternalPort("terminal", "Terminal", "serial", {
      send(_b: number) {},
      receive(b: number) { received.push(b); },
    });

    const ports = bus.getAvailablePorts();
    expect(ports).toHaveLength(1);
    expect(ports[0].componentId).toBe("external");
    expect(ports[0].id).toBe("terminal");
  });

  it("external port can connect to component port", () => {
    const bus = new PeripheralBus();
    const uart = new MockSerialDevice("uart");
    bus.scanComponents([uart]);

    const terminalReceived: number[] = [];
    bus.registerExternalPort("terminal", "Terminal", "serial", {
      send(_b: number) {},
      receive(b: number) { terminalReceived.push(b); },
    });

    bus.connect("uart:serial-0", "external:terminal");

    // UART sends → terminal receives
    const uartHandler = bus.getHandler("uart:serial-0") as SerialPortHandler;
    uartHandler.send(0x48); // 'H'
    expect(terminalReceived).toEqual([0x48]);

    // Terminal sends → UART receives
    const termHandler = bus.getHandler("external:terminal") as SerialPortHandler;
    termHandler.send(0x49); // 'I'
    expect(uart.received).toEqual([0x49]);
  });

  it("removeExternalPort disconnects and removes", () => {
    const bus = new PeripheralBus();
    bus.registerExternalPort("terminal", "Terminal", "serial", {
      send() {},
      receive() {},
    });
    expect(bus.hasPort("external:terminal")).toBe(true);
    bus.removeExternalPort("terminal");
    expect(bus.hasPort("external:terminal")).toBe(false);
  });

  it("external ports survive scanComponents", () => {
    const bus = new PeripheralBus();
    bus.registerExternalPort("terminal", "Terminal", "serial", {
      send() {},
      receive() {},
    });

    bus.scanComponents([]); // rescan with no components

    expect(bus.hasPort("external:terminal")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Real UART integration
// ---------------------------------------------------------------------------

describe("Trs80UART PortProvider", () => {
  it("implements PortProvider", () => {
    const uart = new Trs80UART("uart", {});
    expect(isPortProvider(uart)).toBe(true);
  });

  it("exposes serial-0 port", () => {
    const uart = new Trs80UART("uart", {});
    const ports = uart.getPorts();
    expect(ports).toHaveLength(1);
    expect(ports[0].id).toBe("serial-0");
    expect(ports[0].type).toBe("serial");
  });

  it("port receive feeds into UART RX buffer", () => {
    const uart = new Trs80UART("uart", {});
    const handler = uart.getPortHandler("serial-0") as SerialPortHandler;
    handler.receive(0x41); // 'A'

    // Should be readable via I/O
    expect(uart.ioRead(0xe9)! & 0x01).toBe(0x01); // RX ready
    expect(uart.ioRead(0xe8)).toBe(0x41);
  });

  it("UART TX flows through peripheral bus to connected port", () => {
    const bus = new PeripheralBus();
    const uart = new Trs80UART("uart", {});
    const received: number[] = [];

    bus.scanComponents([uart as unknown as BusComponent]);
    bus.registerExternalPort("terminal", "Terminal", "serial", {
      send() {},
      receive(b: number) { received.push(b); },
    });
    bus.connect("uart:serial-0", "external:terminal");

    // CPU writes to UART TX register
    uart.ioWrite(0xe8, 0x48); // 'H'

    // Drain output (simulating what the worker frame loop does)
    const bytes = uart.drainOutput();
    // The worker would post these as serialOutput — but we can also verify
    // that if we called the handler's send(), it would route
    const handler = bus.getHandler("uart:serial-0") as SerialPortHandler;
    for (const b of bytes) handler.send(b);

    expect(received).toEqual([0x48]);
  });
});

// ---------------------------------------------------------------------------
// Reset behavior
// ---------------------------------------------------------------------------

describe("PeripheralBus reset", () => {
  it("reset clears connections and non-external ports", () => {
    const bus = new PeripheralBus();
    const a = new MockSerialDevice("a");
    bus.scanComponents([a]);
    bus.registerExternalPort("terminal", "Terminal", "serial", {
      send() {},
      receive() {},
    });
    bus.connect("a:serial-0", "external:terminal");

    bus.reset();

    // Component ports gone, external ports remain
    expect(bus.hasPort("a:serial-0")).toBe(false);
    expect(bus.hasPort("external:terminal")).toBe(true);
    expect(bus.getConnections()).toHaveLength(0);
  });
});
