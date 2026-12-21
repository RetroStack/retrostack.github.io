import { GenericROM } from "@/tools/ide/lib/core/emulator/components/generic/rom";
import { romSizeNote } from "@/tools/ide/lib/rom-loader";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

describe("GenericROM", () => {
  it("reads 0xFF when unprogrammed", () => {
    const rom = new GenericROM("rom", { start: 0xff00, size: 0x100 });
    expect(rom.read(0xff00)).toBe(0xff);
    expect(rom.read(0xffff)).toBe(0xff);
  });

  it("returns undefined for out-of-range reads", () => {
    const rom = new GenericROM("rom", { start: 0xff00, size: 0x100 });
    expect(rom.read(0xfeff)).toBeUndefined();
    expect(rom.read(0x10000)).toBeUndefined();
  });

  it("ignores writes (read-only)", () => {
    const rom = new GenericROM("rom", { start: 0xff00, size: 0x100 });
    rom.loadFromBuffer(new Uint8Array([0x42]));
    expect(rom.write(0xff00, 0x00)).toBe(true); // claims address
    expect(rom.read(0xff00)).toBe(0x42); // value unchanged
  });

  it("returns false for writes outside range", () => {
    const rom = new GenericROM("rom", { start: 0xff00, size: 0x100 });
    expect(rom.write(0x0000, 0x42)).toBe(false);
  });

  it("loads from Uint8Array buffer", () => {
    const rom = new GenericROM("rom", { start: 0x0000, size: 8 });
    rom.loadFromBuffer(new Uint8Array([0x01, 0x02, 0x03, 0x04]));
    expect(rom.read(0x0000)).toBe(0x01);
    expect(rom.read(0x0001)).toBe(0x02);
    expect(rom.read(0x0003)).toBe(0x04);
    expect(rom.read(0x0004)).toBe(0xff); // beyond loaded data
    expect(rom.isLoaded()).toBe(true);
  });

  it("loads from BASE64 string", () => {
    // "Hello" in BASE64 = "SGVsbG8="
    const rom = new GenericROM("rom", { start: 0x0000, size: 8 });
    rom.loadFromBase64("SGVsbG8=");
    expect(rom.read(0x0000)).toBe(0x48); // 'H'
    expect(rom.read(0x0001)).toBe(0x65); // 'e'
    expect(rom.read(0x0002)).toBe(0x6c); // 'l'
    expect(rom.read(0x0003)).toBe(0x6c); // 'l'
    expect(rom.read(0x0004)).toBe(0x6f); // 'o'
    expect(rom.isLoaded()).toBe(true);
  });

  it("truncates buffer to ROM size", () => {
    const rom = new GenericROM("rom", { start: 0x0000, size: 2 });
    rom.loadFromBuffer(new Uint8Array([0x01, 0x02, 0x03, 0x04]));
    expect(rom.read(0x0000)).toBe(0x01);
    expect(rom.read(0x0001)).toBe(0x02);
  });

  it("preserves contents across reset", () => {
    const rom = new GenericROM("rom", { start: 0x0000, size: 4 });
    rom.loadFromBuffer(new Uint8Array([0xaa, 0xbb]));
    rom.reset();
    expect(rom.read(0x0000)).toBe(0xaa);
    expect(rom.read(0x0001)).toBe(0xbb);
  });

  it("reports not loaded when no data provided", () => {
    const rom = new GenericROM("rom", { start: 0x0000, size: 4 });
    expect(rom.isLoaded()).toBe(false);
  });

  it("parses hex string config", () => {
    const rom = new GenericROM("rom", { start: "0xFF00", size: "0x0100" });
    expect(rom.start).toBe(0xff00);
    expect(rom.size).toBe(0x100);
  });

  it("loads binary data from BASE64 correctly", () => {
    // Test with bytes 0x00-0x0F
    const bytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    const base64 = btoa(String.fromCharCode(...bytes));
    const rom = new GenericROM("rom", { start: 0x0000, size: 16 });
    rom.loadFromBase64(base64);
    for (let i = 0; i < 16; i++) {
      expect(rom.read(i)).toBe(i);
    }
  });

  it("holds nothing of the image before, where a shorter one is loaded over it", () => {
    // An upload goes into the ROM that is there. The bytes past the end of
    // a shorter image were left as the longer one's, and the ROM said it
    // was loaded: a 4 KB image over a 12 KB one read as a blend of the two.
    const rom = new GenericROM("rom", { start: 0x0000, size: 12 });
    rom.loadFromBuffer(new Uint8Array(12).fill(0x11));
    rom.loadFromBuffer(new Uint8Array(4).fill(0x22));

    expect(Array.from({ length: 12 }, (_, address) => rom.read(address))).toEqual([0x22, 0x22, 0x22, 0x22, ...new Array(8).fill(0xff)]);
  });

  it("holds nothing of a patch made to the image before, either", () => {
    const rom = new GenericROM("rom", { start: 0x0000, size: 8 });
    rom.loadFromBuffer(new Uint8Array(8).fill(0x11));
    rom.debugWrite(6, 0x99);
    rom.loadFromBuffer(new Uint8Array(4).fill(0x22));

    expect(rom.read(6)).toBe(0xff);
    expect(rom.hasShadow()).toBe(false);
  });
});

describe("an image that is not the size of the ROM it goes into", () => {
  const config = {
    name: "Test",
    components: [{ type: "generic-rom", id: "rom", config: { start: "0x0000", size: "0x3000" } }],
    roms: [{ componentId: "rom", description: "Level II BASIC ROM (12KB)" }],
  } as unknown as MachineConfig;

  it("is said to be short, and what the rest reads", () => {
    expect(romSizeNote(config, "rom", 4096)).toBe("Level II BASIC ROM (12KB): the image is 4,096 bytes and the ROM holds 12,288. The rest of it reads FFH.");
  });

  it("is said to be long, and how much of it is used", () => {
    expect(romSizeNote(config, "rom", 16384)).toBe("Level II BASIC ROM (12KB): the image is 16,384 bytes and the ROM holds 12,288. Only the first 12,288 are used.");
  });

  it("is not remarked on when it is the size, or when the ROM is not one whose size is known", () => {
    expect(romSizeNote(config, "rom", 0x3000)).toBeNull();
    expect(romSizeNote(config, "other", 16)).toBeNull();
  });
});
