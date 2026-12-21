/**
 * The 6850's interrupt line: low for as long as there is a reason for it.
 *
 * The line was a flag raised when a byte arrived in an empty receiver, and
 * dropped by the read that took it. The read that took a byte also brought
 * the next one in from the buffer, with the receiver full again and the flag
 * still down: after the first byte of anything typed or pasted, a program
 * that waits for interrupts got no more of them. And the transmitter's
 * interrupt, control bits 6 and 5 at 01, was never raised at all.
 *
 * The line is now worked out whenever it is asked for: a byte waiting with
 * receive interrupts on, or room to send with transmit interrupts on.
 */
import { ACIA6850 } from "@/tools/ide/lib/core/emulator/components/chips/acia-6850";

const CONTROL = 0x8004;
const DATA = 0x8005;
/** Divide by 16, 8 bits and one stop bit, and the interrupts given. */
const control = (receive: boolean, transmit: boolean) => (receive ? 0x80 : 0) | (transmit ? 0x20 : 0) | 0x15;

function acia(receive: boolean, transmit = false): ACIA6850 {
  const chip = new ACIA6850("acia", { start: CONTROL, size: 2 });
  chip.write(CONTROL, 0x03); // master reset
  chip.write(CONTROL, control(receive, transmit));
  return chip;
}
const irqBit = (chip: ACIA6850) => (chip.read(CONTROL)! & 0x80) !== 0;

describe("the 6850's receive interrupt", () => {
  it("stays for every byte of a burst, until the last is read", () => {
    const chip = acia(true);
    for (const byte of [0x41, 0x42, 0x43]) chip.receiveFromExternal(byte);

    expect(chip.read(DATA)).toBe(0x41);
    expect(chip.read(DATA)).toBe(0x42);
    // The third is waiting, and the line says so. It was down from the first read on.
    expect([chip.interruptRequest(), irqBit(chip)]).toEqual([true, true]);

    expect(chip.read(DATA)).toBe(0x43);
    expect([chip.interruptRequest(), irqBit(chip)]).toEqual([false, false]);
  });

  it("is not raised with receive interrupts off, though a byte waits", () => {
    const chip = acia(false);
    chip.receiveFromExternal(0x41);

    expect([chip.interruptRequest(), irqBit(chip), chip.read(CONTROL)! & 0x01]).toEqual([false, false, 1]);
  });

  it("is raised for a byte that was already waiting when they are turned on", () => {
    const chip = acia(false);
    chip.receiveFromExternal(0x41);
    chip.write(CONTROL, control(true, false));

    expect(chip.interruptRequest()).toBe(true);
  });

  it("is not left by a debugger's look at the data register", () => {
    const chip = acia(true);
    chip.receiveFromExternal(0x41);
    chip.peek(DATA);

    expect(chip.interruptRequest()).toBe(true);
  });
});

describe("the 6850's transmit interrupt", () => {
  it("is raised while there is room to send and control bits 6 and 5 are 01", () => {
    expect(acia(false, true).interruptRequest()).toBe(true);
    expect(acia(false, false).interruptRequest()).toBe(false);
  });

  it("is not raised by the other settings of those bits, which only move RTS or send a break", () => {
    for (const bits of [0x40, 0x60]) {
      const chip = acia(false);
      chip.write(CONTROL, 0x15 | bits);
      expect([bits, chip.interruptRequest()]).toEqual([bits, false]);
    }
  });
});

describe("the 6850 held in master reset", () => {
  it("asks for nothing, whatever else the control byte says", () => {
    const chip = acia(true, true);
    chip.receiveFromExternal(0x41);
    chip.write(CONTROL, 0xa3);

    expect([chip.interruptRequest(), irqBit(chip)]).toEqual([false, false]);
  });
});
