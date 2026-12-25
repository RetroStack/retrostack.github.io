/**
 * Device self-test report and known-failing allowlist generator.
 *
 *   npm run test:devices:report      # report; exit 1 on drift
 *   npm run test:devices:allowlist   # rewrite the allowlist
 *
 * Drift means a device fails that the allowlist does not mention, or an
 * allowlisted device now passes. CI runs the report form.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { runAllDeviceTests } from "@/tools/logic/lib/testing/DeviceTestRunner";
import {
  classifyDeviceResults,
  renderKnownFailingModule,
  KNOWN_FAILING_MODULE_PATH,
} from "@/tools/logic/lib/testing/device-test-report";
import { KNOWN_FAILING_DEVICES } from "@/tools/logic/lib/testing/known-failing-devices";
import { fail, runMain } from "./lib/cli";

const SCRIPT = "test:devices:report";

function main(): void {
  const emit = process.argv.includes("--emit-allowlist");
  const results = runAllDeviceTests();
  const classification = classifyDeviceResults(results, KNOWN_FAILING_DEVICES);

  const passed = results.filter((result) => result.passed).length;
  console.log(`${results.length} devices with tests: ${passed} pass, ${classification.failing.length} fail`);
  for (const result of results.filter((result) => !result.passed)) {
    const flag = KNOWN_FAILING_DEVICES.has(result.deviceType) ? "known" : "NEW";
    console.log(`  ${flag.padEnd(5)} ${result.deviceType.padEnd(14)} ${result.failedTests}/${result.totalTests} failing`);
  }

  if (emit) {
    const allowlistModule = renderKnownFailingModule(classification.failing);
    const current = readFileSync(KNOWN_FAILING_MODULE_PATH, "utf8");
    if (current === allowlistModule) {
      console.log(`${KNOWN_FAILING_MODULE_PATH} is up to date`);
    } else {
      writeFileSync(KNOWN_FAILING_MODULE_PATH, allowlistModule);
      console.log(`wrote ${KNOWN_FAILING_MODULE_PATH} (${classification.failing.length} entries)`);
    }
    return;
  }

  if (classification.newlyFailing.length > 0) {
    console.log(`newly failing (not in the allowlist): ${classification.newlyFailing.join(", ")}`);
  }
  if (classification.fixed.length > 0) {
    console.log(`fixed (still in the allowlist): ${classification.fixed.join(", ")}`);
  }
  if (classification.newlyFailing.length > 0 || classification.fixed.length > 0) {
    fail(SCRIPT, "Allowlist drift - run `npm run test:devices:allowlist` and commit the result.");
  }
  console.log("Allowlist matches the failing set.");
}

void runMain(SCRIPT, main);
