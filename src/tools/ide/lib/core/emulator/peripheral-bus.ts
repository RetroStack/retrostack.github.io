/**
 * PeripheralBus — manages inter-component port connections.
 *
 * Components expose typed ports (serial, parallel, audio). The PeripheralBus
 * scans components for PortProvider implementations, registers their ports,
 * and manages connections between them. When data is sent on one port, it is
 * automatically routed to the connected port's receive handler.
 *
 * Virtual "external" ports can be registered for UI bridges (terminal panel,
 * printer output, audio output, etc.).
 */

import type { BusComponent } from "@/tools/ide/lib/types/emulator";
import type {
  PeripheralPort,
  PortType,
  AnyPortHandler,
  SerialPortHandler,
  ParallelPortHandler,
  AudioPortHandler,
} from "@/tools/ide/lib/types/peripheral-port";
import { isPortProvider, makePortKey } from "@/tools/ide/lib/types/peripheral-port";

interface RegisteredPort {
  port: PeripheralPort;
  handler: AnyPortHandler;
  /** The original handler before wrapping with routing */
  originalHandler: AnyPortHandler;
}

export class PeripheralBus {
  /** All registered ports: portKey → registered port */
  private ports = new Map<string, RegisteredPort>();

  /** Active connections: portKey → connected portKey */
  private connections = new Map<string, string>();

  /**
   * Scan all bus components for PortProvider interface and register their ports.
   * Call this after all components are added to the bus.
   */
  scanComponents(components: readonly BusComponent[]): void {
    // Remove non-external ports (keep virtual external ports)
    for (const [key] of this.ports) {
      if (!key.startsWith("external:")) {
        this.ports.delete(key);
      }
    }

    for (const component of components) {
      if (isPortProvider(component)) {
        const ports = component.getPorts();
        for (const port of ports) {
          const handler = component.getPortHandler(port.id);
          if (handler) {
            const key = makePortKey(port.componentId, port.id);
            this.ports.set(key, {
              port: { ...port, componentId: component.id },
              handler,
              originalHandler: handler,
            });
          }
        }
      }
    }

    // Re-wire existing connections that are still valid
    for (const [keyA, keyB] of this.connections) {
      if (this.ports.has(keyA) && this.ports.has(keyB)) {
        this.wireConnection(keyA, keyB);
      } else {
        this.connections.delete(keyA);
        this.connections.delete(keyB);
      }
    }
  }

  /**
   * Register a virtual external port (e.g. "external:terminal").
   * External ports represent UI-side endpoints — the terminal panel, printer output, etc.
   */
  registerExternalPort(portId: string, label: string, type: PortType, handler: AnyPortHandler): void {
    const key = makePortKey("external", portId);
    const port: PeripheralPort = {
      id: portId,
      label,
      type,
      direction: "bidirectional",
      componentId: "external",
    };
    this.ports.set(key, { port, handler, originalHandler: handler });
  }

  /** Remove an external port */
  removeExternalPort(portId: string): void {
    const key = makePortKey("external", portId);
    this.disconnect(key);
    this.ports.delete(key);
  }

  /**
   * Connect two ports. Data sent on portA routes to portB's receive, and vice versa.
   * Returns true if connection was established.
   */
  connect(portKeyA: string, portKeyB: string): boolean {
    const a = this.ports.get(portKeyA);
    const b = this.ports.get(portKeyB);
    if (!a || !b) return false;

    // Ports must be compatible types
    if (a.port.type !== b.port.type) return false;

    // Disconnect any existing connections on these ports
    this.disconnect(portKeyA);
    this.disconnect(portKeyB);

    // Record the connection (bidirectional)
    this.connections.set(portKeyA, portKeyB);
    this.connections.set(portKeyB, portKeyA);

    // Wire the data routing
    this.wireConnection(portKeyA, portKeyB);

    return true;
  }

  /** Disconnect a port from whatever it's connected to */
  disconnect(portKey: string): void {
    const other = this.connections.get(portKey);
    if (!other) return;

    this.connections.delete(portKey);
    this.connections.delete(other);

    // Restore original handlers (remove routing wrappers)
    const a = this.ports.get(portKey);
    const b = this.ports.get(other);
    if (a) a.handler = a.originalHandler;
    if (b) b.handler = b.originalHandler;
  }

  /** Get all available ports, optionally filtered by type */
  getAvailablePorts(type?: PortType): PeripheralPort[] {
    const result: PeripheralPort[] = [];
    for (const { port } of this.ports.values()) {
      if (!type || port.type === type) {
        result.push(port);
      }
    }
    return result;
  }

  /** Get what a port is connected to (returns the other port key, or null) */
  getConnection(portKey: string): string | null {
    return this.connections.get(portKey) ?? null;
  }

  /** Get all active connections as [portKeyA, portKeyB] pairs (deduplicated) */
  getConnections(): [string, string][] {
    const seen = new Set<string>();
    const result: [string, string][] = [];
    for (const [a, b] of this.connections) {
      const pairKey = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!seen.has(pairKey)) {
        seen.add(pairKey);
        result.push([a, b]);
      }
    }
    return result;
  }

  /** Check if a port key is registered */
  hasPort(portKey: string): boolean {
    return this.ports.has(portKey);
  }

  /** Get port descriptor by key */
  getPort(portKey: string): PeripheralPort | null {
    return this.ports.get(portKey)?.port ?? null;
  }

  /** Get the handler for a port (useful for external ports to push data) */
  getHandler(portKey: string): AnyPortHandler | null {
    return this.ports.get(portKey)?.handler ?? null;
  }

  /** Reset — disconnect all, clear non-external ports */
  reset(): void {
    this.connections.clear();
    for (const [key] of this.ports) {
      if (!key.startsWith("external:")) {
        this.ports.delete(key);
      }
    }
  }

  // --- Private ---

  /**
   * Wire data routing between two connected ports.
   * Wraps the handlers so that send() on one calls receive() on the other.
   */
  private wireConnection(keyA: string, keyB: string): void {
    const a = this.ports.get(keyA);
    const b = this.ports.get(keyB);
    if (!a || !b) return;

    if (a.port.type === "serial" && b.port.type === "serial") {
      this.wireSerial(a, b);
    } else if (a.port.type === "parallel" && b.port.type === "parallel") {
      this.wireParallel(a, b);
    } else if (a.port.type === "audio" && b.port.type === "audio") {
      this.wireAudio(a, b);
    }
  }

  private wireSerial(a: RegisteredPort, b: RegisteredPort): void {
    const handlerA = a.originalHandler as SerialPortHandler;
    const handlerB = b.originalHandler as SerialPortHandler;

    // Wrap A's send to call B's receive
    const wrappedA: SerialPortHandler = {
      send(byte: number) {
        handlerA.send(byte);
        handlerB.receive(byte);
      },
      receive(byte: number) {
        handlerA.receive(byte);
      },
    };

    // Wrap B's send to call A's receive
    const wrappedB: SerialPortHandler = {
      send(byte: number) {
        handlerB.send(byte);
        handlerA.receive(byte);
      },
      receive(byte: number) {
        handlerB.receive(byte);
      },
    };

    a.handler = wrappedA;
    b.handler = wrappedB;
  }

  private wireParallel(a: RegisteredPort, b: RegisteredPort): void {
    const handlerA = a.originalHandler as ParallelPortHandler;
    const handlerB = b.originalHandler as ParallelPortHandler;

    const wrappedA: ParallelPortHandler = {
      sendData(data: number) {
        handlerA.sendData(data);
        handlerB.receiveData(data);
      },
      receiveData(data: number) { handlerA.receiveData(data); },
      setControl(line: string, value: boolean) {
        handlerA.setControl(line, value);
      },
      getStatus(line: string) { return handlerA.getStatus(line); },
    };

    const wrappedB: ParallelPortHandler = {
      sendData(data: number) {
        handlerB.sendData(data);
        handlerA.receiveData(data);
      },
      receiveData(data: number) { handlerB.receiveData(data); },
      setControl(line: string, value: boolean) {
        handlerB.setControl(line, value);
      },
      getStatus(line: string) { return handlerB.getStatus(line); },
    };

    a.handler = wrappedA;
    b.handler = wrappedB;
  }

  private wireAudio(a: RegisteredPort, b: RegisteredPort): void {
    const handlerA = a.originalHandler as AudioPortHandler;
    const handlerB = b.originalHandler as AudioPortHandler;

    const wrappedA: AudioPortHandler = {
      sendSamples(samples: Float32Array) {
        handlerA.sendSamples(samples);
        handlerB.receiveSamples(samples);
      },
      receiveSamples(samples: Float32Array) { handlerA.receiveSamples(samples); },
    };

    const wrappedB: AudioPortHandler = {
      sendSamples(samples: Float32Array) {
        handlerB.sendSamples(samples);
        handlerA.receiveSamples(samples);
      },
      receiveSamples(samples: Float32Array) { handlerB.receiveSamples(samples); },
    };

    a.handler = wrappedA;
    b.handler = wrappedB;
  }
}
