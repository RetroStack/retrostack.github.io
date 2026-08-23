/**
 * Boot smoke matrix: every registered machine must construct, expose a CPU, and execute.
 *
 * Two things make this the guard the suite was missing.
 *
 * First, it is driven off src/machines/index.ts rather than a hand-maintained list, so a
 * newly added machine is covered automatically — machine.test.ts covered 11 of the 14
 * registered configs, and nobody noticed.
 *
 * Second, it registers components through the PRODUCTION path. machine.test.ts uses
 * registerAllComponents(), which has zero production callers and skips five registration
 * steps the real bootstrap performs. Testing the path nothing ships is what let the two
 * diverge in the first place.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import machineLoaders from "@/tools/ide/lib/machines";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { isDisplayCapable } from "@/tools/ide/lib/types/emulator";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

registerAllPlugins();

const MACHINES_DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const ROMS_DIR = path.join(process.cwd(), "public/roms");
const MACHINE_IDS = Object.keys(machineLoaders);

function loadConfig(id: string): MachineConfig {
  return JSON.parse(
    readFileSync(path.join(MACHINES_DIR, `${id}.json`), "utf8"),
  ) as MachineConfig;
}

/** Serve ROMs from public/roms when present; machines without them still boot. */
function romResolver(file: string): Uint8Array | null {
  const p = path.join(ROMS_DIR, file);
  return existsSync(p) ? new Uint8Array(readFileSync(p)) : null;
}

describe("machine registry", () => {
  it("registers a plausible number of machines", () => {
    expect(MACHINE_IDS.length).toBeGreaterThanOrEqual(14);
  });

  it("has a config file for every registered id", () => {
    for (const id of MACHINE_IDS) {
      expect(existsSync(path.join(MACHINES_DIR, `${id}.json`))).toBe(true); // id
    }
  });

  it("registers every config file that exists", () => {
    // trs80-model1-diag.json shipped for a long time with a display adapter registered
    // for it but no entry here, so it was unreachable from the UI.
    const onDisk = readdirSync(MACHINES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""))
      .sort();
    expect(onDisk).toEqual([...MACHINE_IDS].sort());
  });
});

describe("every registered machine boots", () => {
  for (const id of MACHINE_IDS) {
    it(`${id} constructs, exposes a CPU, and steps`, () => {
      const config = loadConfig(id);
      const machine = new Machine(config);

      const cpu = machine.getCpu();
      expect(cpu).toBeDefined(); // `${id} has no CPU component`
      expect(typeof cpu.step).toBe("function");

      machine.loadRoms(romResolver);
      machine.reset();

      // Execute real instructions. Without ROMs this runs whatever the empty address
      // space decodes to, which is still a genuine exercise of the bus and the core.
      let cycles = 0;
      for (let i = 0; i < 200; i++) cycles += machine.step();
      expect(cycles).toBeGreaterThan(0); // `${id} executed no cycles`
      expect(Number.isFinite(cpu.pc)).toBe(true);
      expect(cpu.pc).toBeGreaterThanOrEqual(0);
      expect(cpu.pc).toBeLessThanOrEqual(0xffff);
    });
  }
});

describe("every machine with a display can render", () => {
  for (const id of MACHINE_IDS) {
    it(`${id}`, () => {
      const machine = new Machine(loadConfig(id));
      machine.loadRoms(romResolver);
      machine.reset();
      for (let i = 0; i < 50; i++) machine.step();

      const displays = machine.bus.getComponents().filter(isDisplayCapable);
      // Front-panel machines (Altair, IMSAI) have no display component at all.
      for (const display of displays) {
        const buffer = display.getDisplayBuffer();
        expect(buffer).toBeInstanceOf(Uint8Array); // `${id} display returned nothing`
        expect(buffer.length).toBeGreaterThan(0); // `${id} display buffer is empty`
      }
    });
  }
});

describe("bus wiring", () => {
  it("resolves every declared component to an owner", () => {
    for (const id of MACHINE_IDS) {
      const config = loadConfig(id);
      const machine = new Machine(config);
      for (const component of config.components ?? []) {
        expect(machine.bus.getComponent(component.id)).toBeDefined(); // `${id}: component "${component.id}" was declared but not constructed`
      }
    }
  });
});
