/**
 * The 8279's queue of keys, and which of its two memories a read gives.
 *
 * As MAME's i8279 device has the chip (fetched): the queue holds eight keys;
 * the status register counts them in bits 0 to 2, and says full in bit 3,
 * read with nothing there in bit 4 and a key lost in bit 5; a read of the
 * data register gives the queue after a Read FIFO command and the display's
 * memory after a Read Display RAM command; bit 7, display unavailable, is
 * clear while the chip is doing nothing.
 *
 * The queue had no end, and its count was its length cut to three bits:
 * eight keys waiting read as none. A data read gave a key whenever there was
 * one, whatever had been asked for. Bit 7 was always set.
 */
import { Chip8279 } from "@/tools/ide/lib/core/emulator/components/chips/chip-8279";

const DATA = 0x1800;
const CONTROL = 0x1900;
const FULL = 0x08;
const UNDERRUN = 0x10;
const OVERRUN = 0x20;

const chip = () => new Chip8279("8279", { start: DATA, size: 0x200 });
const press = (device: Chip8279, ...codes: number[]) => codes.forEach((code) => device.keyDown(0, code));
const status = (device: Chip8279) => device.read(CONTROL)!;

describe("the 8279's queue of keys", () => {
  it("counts the keys waiting, and is not unavailable while it waits", () => {
    const device = chip();
    expect(status(device)).toBe(0x00);

    press(device, 1, 2, 3);
    expect(status(device)).toBe(0x03);
  });

  it("is full at eight, and says so, where eight read as none", () => {
    const device = chip();
    press(device, 1, 2, 3, 4, 5, 6, 7, 8);

    expect(status(device)).toBe(FULL | 0x07);
  });

  it("loses a ninth key and says a key was lost", () => {
    const device = chip();
    press(device, 1, 2, 3, 4, 5, 6, 7, 8, 9);

    expect(status(device)).toBe(OVERRUN | FULL | 0x07);
    // The eight that were there are the eight that are read.
    expect(Array.from({ length: 8 }, () => device.read(DATA))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("is no longer full, nor has lost a key, once one is read", () => {
    const device = chip();
    press(device, 1, 2, 3, 4, 5, 6, 7, 8, 9);
    device.read(DATA);

    expect(status(device)).toBe(0x07);
    press(device, 10);
    expect(status(device)).toBe(FULL | 0x07);
  });

  it("says so when it is read with nothing in it, until a key comes", () => {
    const device = chip();
    press(device, 0x15);
    expect(device.read(DATA)).toBe(0x15);

    // Nothing waiting: the read gives the last key again.
    expect(device.read(DATA)).toBe(0x15);
    expect(status(device)).toBe(UNDERRUN);

    press(device, 0x02);
    expect(status(device)).toBe(0x01);
  });

  it("is emptied, flags and all, by a clear of the queue", () => {
    const device = chip();
    press(device, 1, 2, 3, 4, 5, 6, 7, 8, 9);
    device.write(CONTROL, 0xc2); // clear: CF

    expect(status(device)).toBe(0x00);
  });

  it("is looked at by a debugger without a flag being set or a key taken", () => {
    const device = chip();
    device.peek(DATA);
    expect(status(device)).toBe(0x00);

    press(device, 7);
    expect(device.peek(DATA)).toBe(7);
    expect(status(device)).toBe(0x01);
  });
});

describe("what a read of the 8279's data register gives", () => {
  /** A display memory of 16 bytes, each its own address plus A0H. */
  function written(): Chip8279 {
    const device = chip();
    device.write(CONTROL, 0x90); // write display RAM from 0, moving on
    for (let address = 0; address < 16; address++) device.write(DATA, 0xa0 + address);
    return device;
  }

  it("is the display's memory after Read Display RAM, though a key is waiting", () => {
    // A key in the queue was what every read gave, whatever had been asked for.
    const device = written();
    press(device, 0x09);
    device.write(CONTROL, 0x73); // read display RAM from 3, moving on

    expect([device.read(DATA), device.read(DATA)]).toEqual([0xa3, 0xa4]);
    expect(status(device) & 0x07).toBe(1);
  });

  it("is the queue again after Read FIFO", () => {
    const device = written();
    press(device, 0x09);
    device.write(CONTROL, 0x73);
    device.read(DATA);
    device.write(CONTROL, 0x40); // read FIFO

    expect(device.read(DATA)).toBe(0x09);
  });

  it("is the queue before either is asked for, as the chip comes up", () => {
    const device = written();
    press(device, 0x11);

    expect(device.read(DATA)).toBe(0x11);
  });
});
