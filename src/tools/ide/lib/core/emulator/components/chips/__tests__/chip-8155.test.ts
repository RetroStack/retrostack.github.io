/**
 * The 8155's six registers, as MAME's i8155 device has them: command and
 * status, ports A, B and C, and the timer's two.
 *
 * Reading register 0 gave the command byte back, where the chip gives its
 * status; port C was a latch whatever mode it was in; and the timer started
 * when its high register was written, with no command and no flag to say it
 * had finished.
 */
import { Chip8155 } from "@/tools/ide/lib/core/emulator/components/chips/chip-8155";

const COMMAND = 0x20;
const PORT_A = 0x21;
const PORT_B = 0x22;
const PORT_C = 0x23;
const TIMER_LOW = 0x24;
const TIMER_HIGH = 0x25;

/** Command bits. */
const A_OUT = 0x01;
const B_OUT = 0x02;
const C_OUT = 0x0c;
const TIMER_STOP = 0x40;
const TIMER_STOP_AFTER_TC = 0x80;
const TIMER_START = 0xc0;
/** The status bit that says the timer reached its terminal count. */
const TIMER_FLAG = 0x40;
/** Timer modes, in the top two bits of the high register. */
const SINGLE_PULSE = 0x80;
const PULSE_EVERY_TIME = 0xc0;

const chip = () => new Chip8155("ramio", { start: "0x2000" });
/** Load a count and a mode into the timer's registers. */
function count(io: Chip8155, length: number, mode: number) {
  io.ioWrite(TIMER_LOW, length & 0xff);
  io.ioWrite(TIMER_HIGH, ((length >> 8) & 0x3f) | mode);
}

describe("the status register", () => {
  it("is what register 0 reads as: not the command that was written there", () => {
    const io = chip();

    io.ioWrite(COMMAND, A_OUT | B_OUT | 0x30);

    expect(io.ioRead(COMMAND)).toBe(0x00);
  });

  it("raises its timer flag at the terminal count, and drops it once it has been read", () => {
    const io = chip();
    count(io, 100, SINGLE_PULSE);
    io.ioWrite(COMMAND, TIMER_START);

    io.tick(99);
    expect(io.ioRead(COMMAND)).toBe(0x00);
    io.tick(1);

    expect([io.ioRead(COMMAND), io.ioRead(COMMAND)]).toEqual([TIMER_FLAG, 0x00]);
  });
});

describe("ports A and B", () => {
  it("read their pins as inputs and their latch as outputs", () => {
    const io = chip();
    io.setPortAInput(0x5a);
    io.setPortBInput(0xa5);
    io.ioWrite(PORT_A, 0x11);
    io.ioWrite(PORT_B, 0x22);

    expect([io.ioRead(PORT_A), io.ioRead(PORT_B)]).toEqual([0x5a, 0xa5]);

    // What was written while they were inputs is there when they become outputs.
    io.ioWrite(COMMAND, A_OUT | B_OUT);
    expect([io.ioRead(PORT_A), io.ioRead(PORT_B)]).toEqual([0x11, 0x22]);
  });
});

describe("port C", () => {
  it("reads its six pins while it is an input, with the two bits it has not got as ones", () => {
    // It read back whatever had last been written to it, in every mode.
    const io = chip();
    io.setPortCInput(0x15);
    io.ioWrite(PORT_C, 0x2a);

    expect(io.ioRead(PORT_C)).toBe(0xc0 | 0x15);
  });

  it("reads its latch once the command makes it an output, six bits of it", () => {
    const io = chip();
    io.setPortCInput(0x15);
    io.ioWrite(COMMAND, C_OUT);
    io.ioWrite(PORT_C, 0xea);

    expect(io.ioRead(PORT_C)).toBe(0xc0 | 0x2a);
  });

  it.each([0x04, 0x08])("reads no pins in the strobed mode %i, which is not modelled", (mode) => {
    const io = chip();
    io.setPortCInput(0x15);
    io.ioWrite(PORT_C, 0x2a);
    io.ioWrite(COMMAND, mode);

    expect(io.ioRead(PORT_C)).toBe(0xc0);
  });
});

describe("the timer", () => {
  it("does not start because its registers were written: it waits for the command", () => {
    const io = chip();
    count(io, 10, SINGLE_PULSE);

    io.tick(1000);

    expect(io.ioRead(COMMAND)).toBe(0x00);
    expect(io.getState()).toMatchObject({ timerRunning: false });
  });

  it("gives its registers back while it is stopped, and what is left of the count while it runs", () => {
    const io = chip();
    count(io, 0x1234, SINGLE_PULSE);
    expect([io.ioRead(TIMER_LOW), io.ioRead(TIMER_HIGH)]).toEqual([0x34, 0x12]);

    io.ioWrite(COMMAND, TIMER_START);
    io.tick(0x34);

    // 1200H left, and the mode it was started in.
    expect([io.ioRead(TIMER_LOW), io.ioRead(TIMER_HIGH)]).toEqual([0x00, 0x12 | SINGLE_PULSE]);
  });

  it("stops after one count in a single-pulse mode", () => {
    const io = chip();
    count(io, 100, SINGLE_PULSE);
    io.ioWrite(COMMAND, TIMER_START);

    io.tick(100);
    io.ioRead(COMMAND);
    io.tick(1000);

    expect(io.ioRead(COMMAND)).toBe(0x00);
    expect(io.getState()).toMatchObject({ timerRunning: false });
  });

  it("starts again by itself in an automatic mode, and counts on through a long tick", () => {
    const io = chip();
    count(io, 100, PULSE_EVERY_TIME);
    io.ioWrite(COMMAND, TIMER_START);

    io.tick(100);
    expect(io.ioRead(COMMAND)).toBe(TIMER_FLAG);
    io.tick(250);

    expect(io.ioRead(COMMAND)).toBe(TIMER_FLAG);
    expect(io.getState()).toMatchObject({ timerRunning: true, timerCounter: 50 });
  });

  it("stops at once on STOP, and at the next terminal count on STOP AFTER TC", () => {
    const io = chip();
    count(io, 100, PULSE_EVERY_TIME);
    io.ioWrite(COMMAND, TIMER_START);
    io.tick(40);
    io.ioWrite(COMMAND, TIMER_STOP_AFTER_TC);
    io.tick(60);
    expect([io.ioRead(COMMAND), io.getState().timerRunning]).toEqual([TIMER_FLAG, false]);

    io.ioWrite(COMMAND, TIMER_START);
    io.tick(40);
    io.ioWrite(COMMAND, TIMER_STOP);
    io.tick(1000);
    expect([io.ioRead(COMMAND), io.getState().timerRunning]).toEqual([0x00, false]);
  });

  it("takes a new count at the next terminal count when it is started while it runs", () => {
    const io = chip();
    count(io, 100, PULSE_EVERY_TIME);
    io.ioWrite(COMMAND, TIMER_START);
    io.tick(40);
    count(io, 10, PULSE_EVERY_TIME);
    io.ioWrite(COMMAND, TIMER_START);

    io.tick(59);
    expect(io.ioRead(COMMAND)).toBe(0x00);
    io.tick(1);
    expect(io.ioRead(COMMAND)).toBe(TIMER_FLAG);
    io.tick(10);
    expect(io.ioRead(COMMAND)).toBe(TIMER_FLAG);
  });

  it.each([0, 1])("does not run on a count of %i, which is no count", (length) => {
    const io = chip();
    count(io, length, PULSE_EVERY_TIME);
    io.ioWrite(COMMAND, TIMER_START);

    io.tick(1000);

    expect([io.ioRead(COMMAND), io.getState().timerRunning]).toEqual([0x00, false]);
  });

  it("leaves the timer be on a command that has no timer bits", () => {
    const io = chip();
    count(io, 100, SINGLE_PULSE);
    io.ioWrite(COMMAND, TIMER_START);
    io.tick(40);

    io.ioWrite(COMMAND, A_OUT);
    io.tick(60);

    expect(io.ioRead(COMMAND)).toBe(TIMER_FLAG);
  });
});

describe("a reset", () => {
  it("makes the ports inputs again, stops the timer and drops its flag, and keeps the count", () => {
    const io = chip();
    io.setPortAInput(0x5a);
    io.ioWrite(COMMAND, A_OUT | C_OUT);
    io.ioWrite(PORT_A, 0x11);
    count(io, 100, SINGLE_PULSE);
    io.ioWrite(COMMAND, A_OUT | C_OUT | TIMER_START);
    io.tick(100);

    io.reset();

    expect([io.ioRead(COMMAND), io.ioRead(PORT_A), io.ioRead(PORT_C)]).toEqual([0x00, 0x5a, 0xc0]);
    // The count as it was written, and the mode it last ran in.
    expect([io.ioRead(TIMER_LOW), io.ioRead(TIMER_HIGH)]).toEqual([100, SINGLE_PULSE]);
    expect(io.getState()).toMatchObject({ timerRunning: false });
  });
});
