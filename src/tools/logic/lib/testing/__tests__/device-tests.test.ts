/**
 * Runs the test cases that device definitions declare about themselves.
 *
 * One describe block per device, so a failure names the device and says
 * whether its truth table or its sequences broke. Devices on the known-failing
 * allowlist are asserted to fail, which keeps the suite green while the
 * burn-down proceeds and makes a fix impossible to land silently.
 */

import {
  runDeviceTests,
  getDevicesWithTests,
  type DeviceTestResult,
} from "@/tools/logic/lib/testing/DeviceTestRunner";
import { DEVICE_INDEX } from "@/tools/logic/lib/devices/index";
import {
  KNOWN_FAILING_DEVICES,
} from "@/tools/logic/lib/testing/known-failing-devices";

/** Cap per device so one badly broken part cannot flood the output. */
const MAX_REPORTED_LINES = 10;

const format = (value: unknown): string =>
  value === undefined ? "undefined" : JSON.stringify(value);

/**
 * Render only the failing cases, as lines.
 *
 * Returning a string rather than a boolean means a failure shows Jest's string
 * diff - which case, which pin, expected vs actual - instead of `false !== true`.
 */
function summarize(lines: string[]): string {
  if (lines.length <= MAX_REPORTED_LINES) return lines.join("\n");
  const shown = lines.slice(0, MAX_REPORTED_LINES);
  return [...shown, `...and ${lines.length - MAX_REPORTED_LINES} more`].join("\n");
}

function truthTableFailures(result: DeviceTestResult): string {
  const lines: string[] = [];
  for (const testCase of result.truthTableResults) {
    if (testCase.passed) continue;
    const label = testCase.description ?? "(no description)";
    if (testCase.error) {
      lines.push(`${label}: ${testCase.error}`);
      continue;
    }
    for (const pin of Object.keys(testCase.expected)) {
      const expected = testCase.expected[pin];
      const actual = testCase.actual[pin];
      if (format(expected) === format(actual)) continue;
      lines.push(`${label}: ${pin} expected ${format(expected)}, got ${format(actual)}`);
    }
  }
  return summarize(lines);
}

function sequenceFailures(result: DeviceTestResult): string {
  const lines: string[] = [];
  for (const sequence of result.sequenceResults) {
    if (sequence.passed) continue;
    for (const step of sequence.steps) {
      if (step.passed) continue;
      if (step.error) {
        lines.push(`${sequence.description} @tick ${step.tick}: ${step.error}`);
        continue;
      }
      for (const pin of Object.keys(step.expected ?? {})) {
        const expected = step.expected?.[pin];
        const actual = step.actual?.[pin];
        if (format(expected) === format(actual)) continue;
        lines.push(
          `${sequence.description} @tick ${step.tick}: ${pin} expected ${format(expected)}, got ${format(actual)}`
        );
      }
    }
  }
  return summarize(lines);
}

describe("DeviceTestRunner", () => {
  it("reports an unknown device type rather than throwing", () => {
    const result = runDeviceTests("UNKNOWN_DEVICE");
    expect(result.passed).toBe(false);
    expect(result.truthTableResults[0].error).toContain("not found");
  });

  it("finds the devices that declare test cases", () => {
    const devices = getDevicesWithTests();
    expect(devices).toContain("BUFFER");
    expect(devices).toContain("INVERTER");
    expect(devices).toContain("AND");
    expect(devices).toContain("D_FLIP_FLOP");
    expect(devices.length).toBeGreaterThanOrEqual(200);
  });
});

describe("known-failing allowlist", () => {
  it("contains only devices that still exist", () => {
    const unknown = [...KNOWN_FAILING_DEVICES].filter((type) => !(type in DEVICE_INDEX));
    expect(unknown).toEqual([]);
  });
});

/**
 * Both halves of one device, as a single string.
 *
 * Kept as one assertion per device because the allowlist is per device: a part
 * that fails only its truth table would otherwise make the sequences half pass,
 * and it.failing treats an unexpected pass as a failure.
 */
function deviceFailures(deviceType: string): string {
  const result = runDeviceTests(deviceType);
  const sections = [
    ["truth table", truthTableFailures(result)],
    ["sequences", sequenceFailures(result)],
  ] as const;
  return sections
    .filter(([, body]) => body !== "")
    .map(([label, body]) => `${label}:\n${body}`)
    .join("\n");
}

describe("device test cases", () => {
  const deviceTypes = getDevicesWithTests().sort();

  describe.each(deviceTypes)("%s", (deviceType) => {
    const check = KNOWN_FAILING_DEVICES.has(deviceType) ? it.failing : it;
    check("passes its declared test cases", () => {
      expect(deviceFailures(deviceType)).toBe("");
    });
  });
});
