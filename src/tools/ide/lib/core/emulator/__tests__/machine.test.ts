/**
 * Machine loading tests for a hand-picked set of configs.
 *
 * machine-smoke.test.ts is the exhaustive one — it is driven off the machine registry, so
 * it cannot fall behind. This file keeps its per-machine assertions but now boots through
 * the production bootstrap like everything else; it used to be the main consumer of
 * registerAllComponents(), the second path that had zero production callers.
 */
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

registerAllPlugins();

// Import all machine configs
import trs80 from "@/tools/ide/lib/machines/trs80-model1.json";
import mpf1 from "@/tools/ide/lib/machines/mpf1.json";
import altair from "@/tools/ide/lib/machines/altair8800.json";
import imsai from "@/tools/ide/lib/machines/imsai8080.json";
import sdk85 from "@/tools/ide/lib/machines/sdk85.json";
import sbc85 from "@/tools/ide/lib/machines/sbc85.json";
import apple1 from "@/tools/ide/lib/machines/apple1.json";
import kim1 from "@/tools/ide/lib/machines/kim1.json";
import c64 from "@/tools/ide/lib/machines/c64.json";
import swtpc from "@/tools/ide/lib/machines/swtpc6800.json";
import et3400 from "@/tools/ide/lib/machines/et3400.json";

const configs: [string, unknown][] = [
  ["trs80-model1", trs80],
  ["mpf1", mpf1],
  ["altair8800", altair],
  ["imsai8080", imsai],
  ["sdk85", sdk85],
  ["sbc85", sbc85],
  ["apple1", apple1],
  ["kim1", kim1],
  ["c64", c64],
  ["swtpc6800", swtpc],
  ["et3400", et3400],
];

describe("machine loading", () => {
  for (const [name, config] of configs) {
    it(`loads ${name} without errors`, () => {
      const machine = new Machine(config as MachineConfig);
      expect(machine).toBeDefined();
    });

    it(`${name} has a valid CPU`, () => {
      const machine = new Machine(config as MachineConfig);
      const cpu = machine.getCpu();
      expect(cpu).toBeDefined();
      expect(typeof cpu.step).toBe("function");
      expect(typeof cpu.pc).toBe("number");
    });

    it(`${name} CPU can step without crashing`, () => {
      const machine = new Machine(config as MachineConfig);
      machine.getCpu().setBus(machine.bus);
      // Step should not throw
      expect(() => machine.step()).not.toThrow();
    });

    it(`${name} can reset without crashing`, () => {
      const machine = new Machine(config as MachineConfig);
      machine.getCpu().setBus(machine.bus);
      expect(() => machine.reset()).not.toThrow();
    });
  }
});
