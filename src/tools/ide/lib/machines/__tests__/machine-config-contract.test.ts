/**
 * What a machine JSON may rely on: the conventions the code derives from it.
 *
 * The CPU component type is `${cpu}-cpu` and the BASIC dialect is named by `basicDialect`
 * (the display adapter is found by `display.type`; see the dom display-registry test). A
 * hand-written map from cpu id to component type used to sit between the config and the
 * registry, and the dialects listed the machines that used them; this pins the convention
 * so neither comes back.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { registerAllPlugins } from "@/tools/ide/lib/core/register-plugins";
import { defaultRegistry } from "@/tools/ide/lib/core/emulator/registry";
import { Machine } from "@/tools/ide/lib/core/emulator/machine";
import { getDialect } from "@/tools/ide/lib/core/basic/dialects";
import { getMachineIds, getMachineManifest, loadMachineConfig } from "@/tools/ide/lib/machine-manifest";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { PROGRAM_FORMAT_IDS } from "@/tools/ide/lib/program-formats";

registerAllPlugins();

const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machines = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")) as MachineConfig);

describe.each(machines.map((m) => [m.id, m] as const))("%s", (_, config) => {
  it("names a CPU whose component is registered as `${cpu}-cpu`", () => {
    expect(defaultRegistry.has(`${config.cpu}-cpu`)).toBe(true);
  });

  it("gets that CPU by convention when it lists no CPU component itself", () => {
    // Seven configs list their CPU under components; the rest rely on auto-creation.
    if (config.components.some((c) => c.type.endsWith("-cpu"))) return;
    expect(new Machine(config).getCpu().type).toBe(`${config.cpu}-cpu`);
  });

  it("names a registered BASIC dialect when it has one", () => {
    if (config.basicDialect === undefined) return;
    expect(getDialect(config.basicDialect)?.id).toBe(config.basicDialect);
  });

  it("names a kind of program file there is, when it says which its programs are", () => {
    if (config.programFormat === undefined) return;
    expect(PROGRAM_FORMAT_IDS).toContain(config.programFormat);
  });
});

/*
 * A built program was downloaded as bytes alone on every machine. These say
 * which file a machine's programs are, where the machine has one of its own.
 */
it("the machines whose programs are a file of their own say so, and the rest give the bytes", () => {
  const own = Object.fromEntries(machines.filter((machine) => machine.programFormat).map((machine) => [machine.id, machine.programFormat]));

  expect(own).toEqual({
    // A C64 LOADs a PRG.
    c64: "prg",
    // A TRS-80's DOS runs a CMD, and other emulators load one into a machine without a DOS.
    "trs80-model1": "cmd",
    "trs80-model1-ei": "cmd",
    "trs80-model1-ei-dd": "cmd",
    // SWTBUG's L loads S1 records.
    swtpc6800: "s19",
  });
});

it("a machine naming a CPU with no registered component fails to build, loudly", () => {
  const bogus: MachineConfig = { ...machines[0], components: [], cpu: "m68000" as MachineConfig["cpu"] };
  expect(() => new Machine(bogus)).toThrow(/m68000-cpu/);
});

describe("loading machine configs", () => {
  function sourceFiles(dir: string, out: string[] = []): string[] {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (name === "__tests__") continue;
    if (statSync(full).isDirectory()) sourceFiles(full, out);
      else if (/\.(ts|tsx)$/.test(name)) out.push(full);
    }
    return out;
  }

  it("reaches every machine JSON on disk", async () => {
    /*
     * `trs80-model1-diag` once shipped as an unreachable machine: it had a
     * registered display adapter and a config file, but no entry in
     * `machineLoaders` - so `loadMachineConfig` returned null and the emulator
     * page silently did nothing. Fixed, and this is what keeps it fixed for
     * every machine, not just that one.
     */
    const onDisk = readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""))
      .sort();

    expect(getMachineIds().sort()).toEqual(onDisk);
  });

  it("loads every id it advertises, and each config names itself", async () => {
    for (const id of getMachineIds()) {
      const config = await loadMachineConfig(id);
      expect(config).not.toBeNull();
      // The filename and the config's own `id` have to agree, or the manifest
      // advertises one name and the emulator builds another.
      expect(config!.id).toBe(id);
    }
  });

  it("returns null for an id it does not know, rather than throwing", async () => {
    await expect(loadMachineConfig("nonexistent-machine")).resolves.toBeNull();
  });

  it("advertises every machine in the manifest the dropdown is built from", async () => {
    const manifest = await getMachineManifest();
    expect(manifest.map((entry) => entry.id).sort()).toEqual(getMachineIds().sort());
    // The dropdown shows `label` and `cpuLabel`; an empty one is a blank row.
    for (const entry of manifest) {
      expect(entry.label.length).toBeGreaterThan(0);
      expect(entry.cpuLabel.length).toBeGreaterThan(0);
    }
  });

  it("goes through machine-manifest only", () => {
    // The Toolbar used to `import(\`@/tools/ide/lib/machines/${id}.json\`)`, which bypasses the
    // manifest's id check and makes the bundler ship every file the glob could name.
    const root = process.cwd();
    const offenders = sourceFiles(path.join(root, "src", "tools", "ide"))
      .filter((f) => /import\(\s*`@\/machines\//.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(root, f));
    expect(offenders).toEqual([]);
  });
});
