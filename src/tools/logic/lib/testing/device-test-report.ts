/**
 * Pure helpers behind scripts/report-device-tests.ts: classify device test
 * results against the known-failing allowlist, and render the allowlist
 * module so the file is generated rather than hand-maintained.
 */
import type { DeviceTestResult } from "@/tools/logic/lib/testing/DeviceTestRunner";

export interface DeviceTestClassification {
  /** Every device whose declared test cases fail right now (sorted). */
  failing: string[];
  /** Failing devices the allowlist does not mention. */
  newlyFailing: string[];
  /** Allowlisted devices that now pass and should leave the list. */
  fixed: string[];
}

export function classifyDeviceResults(
  results: readonly DeviceTestResult[],
  allowlist: ReadonlySet<string>
): DeviceTestClassification {
  const failing = results
    .filter((result) => !result.passed)
    .map((result) => result.deviceType)
    .sort();
  const failingSet = new Set(failing);
  return {
    failing,
    newlyFailing: failing.filter((type) => !allowlist.has(type)),
    fixed: [...allowlist].filter((type) => !failingSet.has(type)).sort(),
  };
}

export const KNOWN_FAILING_MODULE_PATH = "src/tools/logic/lib/testing/known-failing-devices.ts";

/** The allowlist module, deterministic for a given set of failing devices. */
export function renderKnownFailingModule(failing: Iterable<string>): string {
  const entries = [...new Set(failing)].sort();
  const lines = entries.map((type) => `  ${JSON.stringify(type)},`).join("\n");
  return `/**
 * Devices whose own declared test cases do not currently pass.
 *
 * This list is a burn-down, not a specification. Every entry is a device that
 * should pass and does not; the goal is to empty it. It is generated - do not
 * hand-edit. Regenerate with:
 *
 *   npm run test:devices:allowlist
 *
 * The suite asserts these devices FAIL (via it.failing), so fixing one turns
 * its entry red until the entry is removed. That is deliberate: it makes the
 * list self-cleaning rather than something that quietly rots. CI runs
 * \`npm run test:devices:report\`, which fails on any drift between this
 * list and the devices that actually fail.
 */
export const KNOWN_FAILING_DEVICES: ReadonlySet<string> = new Set([
${lines}
]);
`;
}
