import { GenericRAM } from "@/tools/ide/lib/core/emulator/components/generic/ram";

describe("GenericRAM", () => {
  it("reads and writes within range", () => {
    const ram = new GenericRAM("ram", { start: "0x4000", size: "0x100" });
    expect(ram.write(0x4000, 0xab)).toBe(true);
    expect(ram.read(0x4000)).toBe(0xab);
    expect(ram.write(0x40ff, 0xcd)).toBe(true);
    expect(ram.read(0x40ff)).toBe(0xcd);
  });

  it("returns undefined for out-of-range reads", () => {
    const ram = new GenericRAM("ram", { start: 0x4000, size: 0x100 });
    expect(ram.read(0x3fff)).toBeUndefined();
    expect(ram.read(0x4100)).toBeUndefined();
  });

  it("returns false for out-of-range writes", () => {
    const ram = new GenericRAM("ram", { start: 0x4000, size: 0x100 });
    expect(ram.write(0x3fff, 0x42)).toBe(false);
    expect(ram.write(0x4100, 0x42)).toBe(false);
  });

  it("masks values to 8 bits", () => {
    const ram = new GenericRAM("ram", { start: 0, size: 16 });
    ram.write(0, 0x1ff);
    expect(ram.read(0)).toBe(0xff);
  });

  it("initializes to zero", () => {
    const ram = new GenericRAM("ram", { start: 0, size: 4 });
    expect(ram.read(0)).toBe(0);
    expect(ram.read(3)).toBe(0);
  });

  it("resets to zero", () => {
    const ram = new GenericRAM("ram", { start: 0, size: 4 });
    ram.write(0, 0x42);
    ram.reset();
    expect(ram.read(0)).toBe(0);
  });

  it("supports loadData for bulk loading", () => {
    const ram = new GenericRAM("ram", { start: 0x1000, size: 0x100 });
    ram.loadData(new Uint8Array([0x01, 0x02, 0x03]), 0x10);
    expect(ram.read(0x1010)).toBe(0x01);
    expect(ram.read(0x1011)).toBe(0x02);
    expect(ram.read(0x1012)).toBe(0x03);
  });

  it("parses hex string config values", () => {
    const ram = new GenericRAM("ram", { start: "0xC000", size: "0x4000" });
    expect(ram.start).toBe(0xc000);
    expect(ram.size).toBe(0x4000);
  });

  it("exposes state for debugger", () => {
    const ram = new GenericRAM("ram", { start: 0, size: 4 });
    const state = ram.getState();
    expect(state.start).toBe(0);
    expect(state.size).toBe(4);
  });
});
