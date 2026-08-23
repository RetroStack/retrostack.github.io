import {
  classifyDeviceResults,
  renderKnownFailingModule,
} from "@/tools/logic/lib/testing/device-test-report";
import type { DeviceTestResult } from "@/tools/logic/lib/testing/DeviceTestRunner";

function result(deviceType: string, passed: boolean): DeviceTestResult {
  return {
    deviceType,
    displayName: deviceType,
    passed,
    totalTests: 1,
    passedTests: passed ? 1 : 0,
    failedTests: passed ? 0 : 1,
    truthTableResults: [],
    sequenceResults: [],
  };
}

describe("device test report", () => {
  it("classifies failing devices against the allowlist", () => {
    const classification = classifyDeviceResults(
      [result("74LS00", true), result("74LS15", false), result("74LS02", false), result("74LS148", true)],
      new Set(["74LS15", "74LS148"])
    );

    expect(classification.failing).toEqual(["74LS02", "74LS15"]);
    expect(classification.newlyFailing).toEqual(["74LS02"]);
    expect(classification.fixed).toEqual(["74LS148"]);
  });

  it("reports no drift when the allowlist matches the failing set", () => {
    const classification = classifyDeviceResults(
      [result("A", false), result("B", true)],
      new Set(["A"])
    );
    expect(classification.newlyFailing).toEqual([]);
    expect(classification.fixed).toEqual([]);
  });

  it("renders a sorted, deduplicated, stable allowlist module", () => {
    const rendered = renderKnownFailingModule(["B", "A", "B"]);
    expect(rendered).toContain('  "A",\n  "B",\n');
    expect(rendered).not.toContain('"B",\n  "B"');
    expect(rendered).toContain("export const KNOWN_FAILING_DEVICES: ReadonlySet<string> = new Set([");
    expect(rendered).toContain("npm run test:devices:allowlist");
    expect(renderKnownFailingModule(["A", "B"])).toBe(rendered);
  });
});
