import { IO_PORTS, MEMORY_MAP, formatRange, type AddressRange } from "@/systems/trs80-model-i/lib/memoryMap";

describe.each<[string, readonly AddressRange[], number]>([
  ["memory map", MEMORY_MAP, 0xffff],
  ["I/O map", IO_PORTS, 0xff],
])("the %s", (_, ranges, top) => {
  it("runs in address order, with no two ranges overlapping", () => {
    ranges.forEach((range, index) => {
      expect(range.start).toBeLessThanOrEqual(range.end);
      if (index > 0) expect(range.start).toBeGreaterThan(ranges[index - 1]!.end);
    });
  });

  it("stays inside the address space", () => {
    for (const range of ranges) {
      expect(range.start).toBeGreaterThanOrEqual(0);
      expect(range.end).toBeLessThanOrEqual(top);
    }
  });
});

describe("formatRange", () => {
  it("prints both ends as padded upper-case hex, joined by an en dash", () => {
    expect(formatRange({ start: 0x0000, end: 0x2fff }, 4)).toBe("0000–2FFF");
    expect(formatRange({ start: 0xe8, end: 0xeb }, 2)).toBe("E8–EB");
  });

  it("prints a single address once", () => {
    expect(formatRange({ start: 0xff, end: 0xff }, 2)).toBe("FF");
    expect(formatRange({ start: 0x37e0, end: 0x37e0 }, 4)).toBe("37E0");
  });
});
