/** @jest-environment node */
import { ENVELOPE_BUCKETS, MinMaxDecimator, RAW_LIMIT } from "@/tools/schematics/lib/scope/decimate";

const decimate = (values: number[]) => {
  const decimator = new MinMaxDecimator();
  values.forEach((value) => decimator.push(value));
  return decimator.finish();
};

describe("MinMaxDecimator", () => {
  it("keeps records of up to 16k samples whole", () => {
    const values = Array.from({ length: RAW_LIMIT }, (_, i) => Math.sin(i));
    expect(decimate(values)).toEqual({ kind: "raw", values });
  });

  it("reduces a long record to min/max buckets that keep every peak", () => {
    const values = Array.from({ length: 1_000_000 }, (_, i): number => (i % 100 < 50 ? 0 : 5));
    values[123_457] = 9;
    values[654_321] = -3;
    const samples = decimate(values);
    if (samples.kind !== "envelope") throw new Error("expected an envelope");
    expect(Number.isInteger(Math.log2(samples.bucket))).toBe(true);
    expect(samples.min.length).toBeGreaterThanOrEqual(ENVELOPE_BUCKETS);
    expect(samples.min.length).toBeLessThan(2 * ENVELOPE_BUCKETS);
    expect(samples.min.length).toBe(Math.ceil(values.length / samples.bucket));
    expect(Math.max(...samples.max)).toBe(9);
    expect(Math.min(...samples.min)).toBe(-3);
    expect(samples.max[Math.floor(123_457 / samples.bucket)]).toBe(9);
    expect(samples.min[Math.floor(654_321 / samples.bucket)]).toBe(-3);
  });

  it("counts every sample", () => {
    const decimator = new MinMaxDecimator();
    for (let i = 0; i < 20_000; i++) decimator.push(i);
    expect(decimator.count).toBe(20_000);
    const samples = decimator.finish();
    expect(samples.kind === "envelope" && [samples.min[0], samples.max.at(-1)]).toEqual([0, 19_999]);
  });
});
