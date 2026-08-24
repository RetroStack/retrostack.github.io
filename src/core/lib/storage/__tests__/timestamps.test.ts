import { toEpochMs } from "@/core/lib/storage/timestamps";

describe("toEpochMs", () => {
  it("passes epoch milliseconds through", () => {
    expect(toEpochMs(1_700_000_000_000)).toBe(1_700_000_000_000);
    expect(toEpochMs(0)).toBe(0);
  });

  it("parses the ISO strings older records carry", () => {
    expect(toEpochMs("2025-03-04T05:06:07.000Z")).toBe(Date.parse("2025-03-04T05:06:07.000Z"));
    expect(toEpochMs("2025-01-01")).toBe(Date.parse("2025-01-01"));
  });

  it("falls back for absent or unreadable values", () => {
    expect(toEpochMs(undefined, 42)).toBe(42);
    expect(toEpochMs(null, 42)).toBe(42);
    expect(toEpochMs("not a date", 42)).toBe(42);
    expect(toEpochMs(Number.NaN, 42)).toBe(42);
  });

  it("defaults the fallback to now", () => {
    const before = Date.now();
    const result = toEpochMs(undefined);
    expect(result).toBeGreaterThanOrEqual(before);
    expect(result).toBeLessThanOrEqual(Date.now());
  });
});
