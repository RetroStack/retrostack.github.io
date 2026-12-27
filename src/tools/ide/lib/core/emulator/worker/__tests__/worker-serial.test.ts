/**
 * The serial line, both ways, through the worker.
 *
 * - What a UART sent went to the Terminal panel and nowhere else. The printer
 *   plugged into the TRS-80's RS-232 has a line to the UART's port, and the
 *   line carried nothing: only a test ever called the port's `send`.
 * - What the Terminal panel typed was sent to a port called
 *   `external:terminal`, which nothing registers. Every key was dropped.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { PERIPHERALS } from "@/tools/ide/lib/core/emulator/components/peripherals/catalog";
import { assemble } from "@/tools/ide/lib/assembler-service";

const MACHINES_DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machine = (id: string) => readFileSync(path.join(MACHINES_DIR, `${id}.json`), "utf8");

/** Start of user RAM on the Model I. */
const RAM = 0x4000;
/** LD A,'H' / OUT (0E8h),A / JR $: one byte out of the RS-232 board, and then nothing. */
const SEND_H = [0x3e, 0x48, 0xd3, 0xe8, 0x18, 0xfe];
/** The RS-232 board's ports: its data, and its status, whose bit 0 says a byte has come in. */
const UART_DATA = 0xe8;
const UART_STATUS = 0xe9;

let events: WorkerEvent[] = [];
let send: (cmd: WorkerCommand) => void;

function of<T extends WorkerEvent["type"]>(type: T) {
  return events.filter((e) => e.type === type) as Extract<WorkerEvent, { type: T }>[];
}

beforeAll(async () => {
  const stub = {
    postMessage: (event: WorkerEvent) => { events.push(event); },
    onmessage: null as null | ((e: { data: WorkerCommand }) => void),
  };
  (globalThis as unknown as { self: typeof stub }).self = stub;
  await import("@/tools/ide/lib/core/emulator/worker/emulator.worker");
  send = (cmd) => stub.onmessage!({ data: cmd });
});

beforeEach(() => {
  events = [];
});

/** One frame and stop: a start runs a frame at once, before it schedules the next. */
function runOneFrame() {
  send({ type: "start" });
  send({ type: "pause" });
}

/** One byte, read as the debugger reads it: without the side effects a program's read has. */
function peek(address: number, space?: "io"): number {
  events = [];
  send({ type: "readMemory", address, length: 1, space });
  return new Uint8Array(of("memoryData")[0]!.data as ArrayBuffer)[0]!;
}

/** Plug the Epson in as the page does: its component, then the lines its catalogue entry names. */
function plugInThePrinter() {
  const epson = PERIPHERALS.find((peripheral) => peripheral.id === "epson-mx80")!;
  send({ type: "addComponent", componentType: epson.component.type, componentId: epson.component.id, config: epson.component.config });
  for (const line of epson.connections ?? []) send({ type: "connectPorts", portKeyA: line.portA, portKeyB: line.portB });
}

function runTheSender() {
  send({ type: "writeMemory", address: RAM, data: SEND_H });
  send({ type: "writeRegister", register: "pc", value: RAM });
  events = [];
  runOneFrame();
}

describe("what a machine sends from its serial port", () => {
  it("reaches the printer plugged into the port, and the terminal", () => {
    send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
    plugInThePrinter();

    runTheSender();

    expect(of("serialOutput")).toEqual([{ type: "serialOutput", bytes: [0x48], portKey: "uart:serial-0" }]);
    expect(of("peripheralOutput")).toEqual([{ type: "peripheralOutput", componentId: "printer", output: { kind: "printer", bytes: [0x48] } }]);
  });

  it("reaches the terminal alone where nothing is plugged into the port", () => {
    send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });

    runTheSender();

    expect(of("serialOutput")).toEqual([{ type: "serialOutput", bytes: [0x48], portKey: "uart:serial-0" }]);
    expect(of("peripheralOutput")).toEqual([]);
    expect(of("error")).toEqual([]);
  });

  it("stops reaching the printer once its line is unplugged", () => {
    send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
    plugInThePrinter();
    send({ type: "disconnectPort", portKey: "uart:serial-0" });

    runTheSender();

    expect(of("serialOutput")).toHaveLength(1);
    expect(of("peripheralOutput")).toEqual([]);
  });
});

describe("what the terminal types", () => {
  it("comes in at the TRS-80's RS-232 board", () => {
    send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
    expect(peek(UART_STATUS, "io") & 0x01).toBe(0);

    // As the Terminal panel sends a key: a byte, and no port named.
    send({ type: "serialInput", byte: 0x41 });

    expect(peek(UART_STATUS, "io") & 0x01).toBe(0x01);
    expect(peek(UART_DATA, "io")).toBe(0x41);
  });

  it("is not passed on to the printer on the same line", () => {
    send({ type: "loadMachine", configJson: machine("trs80-model1-ei") });
    plugInThePrinter();

    send({ type: "serialInput", byte: 0x41 });
    events = [];
    runOneFrame();

    expect(of("peripheralOutput")).toEqual([]);
    expect(peek(UART_DATA, "io")).toBe(0x41);
  });

  it("comes in at the ACIA of a machine whose terminal is its keyboard", () => {
    // The SWTPC 6800: the ACIA's status at $8004, bit 0 for a byte received, and its data at $8005.
    send({ type: "loadMachine", configJson: machine("swtpc6800") });
    expect(peek(0x8004) & 0x01).toBe(0);

    send({ type: "serialInput", byte: 0x5a });

    expect(peek(0x8004) & 0x01).toBe(0x01);
    expect(peek(0x8005)).toBe(0x5a);
  });

  it("goes nowhere, and says nothing, on a machine with no serial port", () => {
    send({ type: "loadMachine", configJson: machine("trs80-model1") });
    events = [];

    send({ type: "serialInput", byte: 0x41 });

    expect(of("error")).toEqual([]);
  });
});

/*
 * The SBC-85's terminal was on no port: the machine's own example sends each
 * character with OUT 01H, which reached nothing, and what was typed waited in
 * a buffer no instruction could read.
 */
describe("the SBC-85's terminal", () => {
  const sbc85 = machine("sbc85");
  /** The terminal's screen after a frame, a row to a line. */
  const screenAfterAFrame = () => {
    events = [];
    runOneFrame();
    const frame = of("frame").at(-1)!;
    const text = String.fromCharCode(...new Uint8Array(frame.displayBuffer));
    return Array.from({ length: 24 }, (_, row) => text.slice(row * 80, row * 80 + 80).trimEnd());
  };
  const run = (source: string) => {
    const built = assemble(source, "i8085-intel");
    expect(built.errors).toEqual([]);
    send({ type: "writeMemory", address: 0x8000, data: [...built.binary] });
    send({ type: "writeRegister", register: "pc", value: 0x8000 });
  };

  it("shows what the machine's own example prints", () => {
    send({ type: "loadMachine", configJson: sbc85 });
    const example = (JSON.parse(sbc85) as { examples: { source: string }[] }).examples[0]!;

    run(example.source);

    expect(screenAfterAFrame()[0]).toBe("Hello, 8085!");
  });

  it("gives a program the key that was typed, once its status says one is waiting", () => {
    send({ type: "loadMachine", configJson: sbc85 });
    // Wait for a key (status port 00H, bit 0), read it (01H) and send it back.
    run(["    ORG 8000H", "WAIT:", "    IN 00H", "    ANI 01H", "    JZ WAIT", "    IN 01H", "    OUT 01H", "    HLT", ""].join("\n"));
    expect(screenAfterAFrame()[0]).toBe("");

    // A key on the machine's keyboard, which is its terminal: the code is the character.
    send({ type: "keyDown", key: "A", code: 0x41 });

    expect(screenAfterAFrame()[0]).toBe("A");
  });
});
