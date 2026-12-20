/**
 * The 6530's interval timer, as the chip counts: MAME's mos6530.cpp is the
 * reference for every number here.
 *
 * A write to registers 4-7 loads it and picks the prescaler with A0-A1: one
 * count every 1, 8, 64 or 1024 clocks. A3 of the address, on a write or a
 * read, says whether it may interrupt. It runs out one clock after counting
 * past zero, raises its flag, and then keeps counting down from FF once a
 * clock, so a program can read how long ago that was.
 */
import { RIOT6530 } from "@/tools/ide/lib/core/emulator/components/chips/riot-6530";

const BASE = 0x1700;
const riot = () => new RIOT6530("riot", { start: BASE, size: 64 });
const timer = (chip: RIOT6530) => chip.read(BASE + 0x06)!;
const flag = (chip: RIOT6530) => chip.read(BASE + 0x07)! & 0x80;

describe("the 6530's timer", () => {
  it("counts down one for each clock at a prescaler of 1", () => {
    const chip = riot();
    chip.write(BASE + 0x04, 5);

    expect(timer(chip)).toBe(5);
    chip.tick(3);
    expect(timer(chip)).toBe(2);
    expect(flag(chip)).toBe(0);
  });

  it("counts down one for every eight clocks at a prescaler of 8", () => {
    const chip = riot();
    chip.write(BASE + 0x05, 2);

    chip.tick(8);
    expect(timer(chip)).toBe(1);
    chip.tick(8);
    expect(timer(chip)).toBe(0);
    expect(flag(chip)).toBe(0);
  });

  it("raises its flag one clock past zero, and keeps counting from FF once a clock whatever the prescaler", () => {
    // It stopped at zero and stayed there: a program timing how late it was read 0 for ever.
    const chip = riot();
    chip.write(BASE + 0x05, 2);

    chip.tick(17);
    expect(flag(chip)).toBe(0x80);
    chip.tick(10);

    expect(chip.read(BASE + 0x06)).toBe(0xff - 10);
  });

  it("drops the flag when the timer is read, and not when the flag is", () => {
    const chip = riot();
    chip.write(BASE + 0x04, 1);
    chip.tick(2);

    expect([flag(chip), flag(chip)]).toEqual([0x80, 0x80]);
    timer(chip);
    expect(flag(chip)).toBe(0);
  });

  it("goes back to its prescaler from where it was, once it has been read after running out", () => {
    const chip = riot();
    chip.write(BASE + 0x05, 0);
    chip.tick(1 + 8);

    // Eight clocks past running out: F7, and from there one count every eight clocks again.
    expect(timer(chip)).toBe(0xf7);
    chip.tick(8);
    expect(timer(chip)).toBe(0xf6);
  });

  it("interrupts when it was loaded through an address with A3 high, and only then", () => {
    // Registers C-F matched nothing, so a timer loaded to interrupt was never loaded at all.
    const quiet = riot();
    quiet.write(BASE + 0x04, 3);
    quiet.tick(4);
    expect([flag(quiet), quiet.interruptRequest()]).toEqual([0x80, false]);

    const loud = riot();
    loud.write(BASE + 0x0c, 3);
    expect(loud.read(BASE + 0x0e)).toBe(3);
    loud.tick(4);
    expect([flag(loud), loud.interruptRequest()]).toEqual([0x80, true]);

    // Reading it through an address with A3 low takes the permission away again, and the flag with it.
    loud.read(BASE + 0x06);
    loud.tick(300);
    expect(loud.interruptRequest()).toBe(false);
  });

  it("picks the slower prescalers by A0 and A1", () => {
    const by64 = riot();
    by64.write(BASE + 0x06, 1);
    by64.tick(64);
    expect(timer(by64)).toBe(0);

    const by1024 = riot();
    by1024.write(BASE + 0x07, 1);
    by1024.tick(1024);
    expect(timer(by1024)).toBe(0);
    by1024.tick(1);
    expect(flag(by1024)).toBe(0x80);
  });
});
