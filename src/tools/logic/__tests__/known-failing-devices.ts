/**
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
 * `npm run test:devices:report`, which fails on any drift between this
 * list and the devices that actually fail.
 */
export const KNOWN_FAILING_DEVICES: ReadonlySet<string> = new Set([
  "74LS148",
  "74LS15",
  "74LS165",
  "74LS167",
  "74LS197",
  "74LS198",
  "74LS280",
  "74LS636",
  "BREAKPOINT",
  "EDGE_DETECTOR",
]);
