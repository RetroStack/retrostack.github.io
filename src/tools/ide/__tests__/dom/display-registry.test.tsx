/**
 * Every shipped machine, and any machine JSON that only declares `display.type`, must
 * resolve to a display adapter. Type defaults existed for three of the five display types;
 * the TRS-80 and C64 screens were reachable through per-machine pins only, so a new machine
 * declaring `display.type: "video-ram"` rendered nothing.
 */
import "@/tools/ide/testing/dom-setup";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { registerAllUiPlugins } from "@/tools/ide/components/emulator/register-ui-plugins";
import { displayRegistry } from "@/tools/ide/components/emulator/display-registry";
import type { DisplayConfig, MachineConfig } from "@/tools/ide/lib/types/machine-config";

registerAllUiPlugins();

const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machines = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")) as MachineConfig);
const DISPLAY_TYPES: DisplayConfig["type"][] = ["terminal", "seven-segment", "front-panel", "video-ram", "vic-ii"];

describe("display registry", () => {
  it.each(machines.map((m) => [m.id, m] as const))("%s resolves a display adapter", (_, config) => {
    expect(displayRegistry.resolve(config.id, config.display?.type)).not.toBeNull();
  });

  it.each(DISPLAY_TYPES)("a JSON-only machine with display.type %s resolves by type alone", (type) => {
    expect(displayRegistry.resolve("brand-new-machine", type)).not.toBeNull();
  });

  it("gives the TRS-80 and C64 screens to their display types, not only to their machines", () => {
    const byType = (type: DisplayConfig["type"]) => displayRegistry.resolve("brand-new-machine", type);
    expect(byType("video-ram")).toBe(displayRegistry.resolve("trs80-model1", "video-ram"));
    expect(byType("vic-ii")).toBe(displayRegistry.resolve("c64", "vic-ii"));
    expect(byType("video-ram")).not.toBe(byType("vic-ii"));
  });
});
