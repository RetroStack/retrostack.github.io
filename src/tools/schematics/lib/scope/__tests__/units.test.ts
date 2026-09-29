/** @jest-environment node */
import { formatSi, niceStep } from "@/tools/schematics/lib/scope/units";

describe("formatSi", () => {
  it("prints three significant digits with an SI prefix, as the scope does", () => {
    expect([formatSi(1e-5, "s"), formatSi(0.05, "V"), formatSi(1e8, "Sa/s"), formatSi(14000, "pts"), formatSi(-2.5, "V"), formatSi(0, "V")]).toEqual(["10.0µs", "50.0mV", "100MSa/s", "14.0kpts", "-2.50V", "0V"]);
    expect(formatSi(563.6e-9, "s")).toBe("564ns");
  });
});

describe("niceStep", () => {
  it("rounds up to the scope's 1-2-5 sequence", () => {
    expect([niceStep(0.7), niceStep(1), niceStep(1.2), niceStep(3), niceStep(0.035), niceStep(7000)]).toEqual([1, 1, 2, 5, 0.05, 10000]);
  });
});
