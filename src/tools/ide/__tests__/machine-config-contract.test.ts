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
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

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
