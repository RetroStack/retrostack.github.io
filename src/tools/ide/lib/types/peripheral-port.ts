/**
 * Peripheral interconnect port system — generic inter-component communication.
 *
 * Components expose typed ports (serial, parallel, audio, etc.) that can be
 * connected together via a PeripheralBus. This is separate from the CPU
 * address/data bus — it models physical cables between devices (RS-232,
 * Centronics, audio jacks, etc.).
 *
 * Examples:
 *   - UART serial-0 ↔ terminal (serial)
 *   - UART serial-0 ↔ printer serial-in (serial)
 *   - Sound chip audio-out ↔ speaker audio-in (audio)
 */

/** Supported port types for inter-component communication */
export type PortType = "serial" | "parallel" | "audio" | "custom";

/** Data direction from the owning component's perspective */
export type PortDirection = "in" | "out" | "bidirectional";

/** Descriptor for a single port exposed by a component */
export interface PeripheralPort {
  /** Unique port ID within the component (e.g. "serial-0", "parallel-out") */
  id: string;
  /** Human-readable label (e.g. "RS-232 Port", "Centronics Parallel") */
  label: string;
  /** Port type — determines what can connect to it */
  type: PortType;
  /** Data direction from this component's perspective */
  direction: PortDirection;
  /** The component that owns this port (set by PeripheralBus during scan) */
  componentId: string;
}

/**
 * How many bytes a serial receiver holds for a program that has not read
 * them yet. The chips hold one; the queue behind it is the emulator's, so
 * that a paste is not lost to a program that reads a byte at a time. Past
 * it a byte is lost, as it is on the chip.
 */
export const SERIAL_RECEIVE_QUEUE = 4096;

/** Handler for serial (byte-oriented) ports */
export interface SerialPortHandler {
  /** Send a byte out this port (called by the owning component) */
  send(byte: number): void;
  /** Called when a byte arrives on this port (from connected port) */
  receive(byte: number): void;
}

/** Handler for parallel (data + control line) ports */
export interface ParallelPortHandler {
  /** Send a data byte out */
  sendData(data: number): void;
  /** Called when data arrives */
  receiveData(data: number): void;
  /** Set a control line (e.g. "strobe", "ack") */
  setControl(line: string, value: boolean): void;
  /** Read a status line */
  getStatus(line: string): boolean;
}

/** Handler for audio ports (sample buffer oriented) */
export interface AudioPortHandler {
  /** Send audio samples (per frame, ~16.7ms at 60Hz) */
  sendSamples(samples: Float32Array): void;
  /** Called when audio samples arrive from connected port */
  receiveSamples(samples: Float32Array): void;
}

/** Union of all port handler types */
export type AnyPortHandler = SerialPortHandler | ParallelPortHandler | AudioPortHandler;

/**
 * Components that expose peripheral ports implement this interface.
 * The PeripheralBus scans all bus components for this interface during setup.
 */
export interface PortProvider {
  /** Return all ports this component exposes */
  getPorts(): PeripheralPort[];
  /** Get the handler for a specific port by its ID */
  getPortHandler(portId: string): AnyPortHandler | null;
}

/** Check if a BusComponent implements PortProvider */
export function isPortProvider(obj: unknown): obj is PortProvider {
  return (
    typeof obj === "object" &&
    obj !== null &&
    "getPorts" in obj &&
    typeof (obj as PortProvider).getPorts === "function" &&
    "getPortHandler" in obj &&
    typeof (obj as PortProvider).getPortHandler === "function"
  );
}

/**
 * Fully qualified port key: "componentId:portId"
 * Used by PeripheralBus to uniquely identify ports across all components.
 */
export function makePortKey(componentId: string, portId: string): string {
  return `${componentId}:${portId}`;
}

/** Parse a port key back into componentId and portId */
export function parsePortKey(key: string): { componentId: string; portId: string } {
  const idx = key.indexOf(":");
  if (idx < 0) return { componentId: key, portId: "" };
  return { componentId: key.substring(0, idx), portId: key.substring(idx + 1) };
}

/**
 * What a peripheral hands to the UI once per frame. The worker drains every OutputProvider
 * and posts each result as one `peripheralOutput` event; the main thread routes by `kind`.
 */
export type PeripheralOutput =
  | { kind: "printer"; bytes: number[] }
  | { kind: "phoneme"; phonemes: { code: number; inflection: boolean }[] }
  /** A frame of sound: each channel's samples, in -1 to 1, at `sampleRate`. */
  | { kind: "audio"; sampleRate: number; left: Float32Array; right: Float32Array };

/** Components that produce output for the UI implement this. */
export interface OutputProvider {
  /** This frame's output, or null when there is nothing to report. */
  drainPeripheralOutput(): PeripheralOutput | null;
}

/** Check if a BusComponent implements OutputProvider */
export function isOutputProvider(obj: unknown): obj is OutputProvider {
  return (
    typeof obj === "object" &&
    obj !== null &&
    typeof (obj as OutputProvider).drainPeripheralOutput === "function"
  );
}
