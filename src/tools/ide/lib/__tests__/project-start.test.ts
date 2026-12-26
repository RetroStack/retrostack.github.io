/**
 * The file a new project starts with.
 *
 * It began `.ORG 0x4000` on every machine: a TRS-80's address, written as a
 * Z80 assembler writes it. On a KIM-1 the program was put where the board has
 * no memory, and on an Altair the line did not read as its assembler writes.
 */
import "@/tools/ide/testing/dom-setup";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";
import { getCpu } from "@/tools/ide/lib/cpu/registry";
import { parseNum } from "@/tools/ide/lib/parse-num";
import { startProject } from "@/tools/ide/lib/project-files";
import { projectStartSource } from "@/tools/ide/lib/project-start";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useProjectStore } from "@/tools/ide/store/project-store";

registerAllCpus();

const DIR = path.join(process.cwd(), "src/tools/ide/lib/machines");
const machines = readdirSync(DIR)
  .filter((file) => file.endsWith(".json"))
  .map((file) => JSON.parse(readFileSync(path.join(DIR, file), "utf8")) as MachineConfig);
const machine = (id: string) => machines.find((config) => config.id === id)!;
const profileOf = (config: MachineConfig) => getCpu(config.cpu).syntaxProfiles.find((profile) => profile.variant === config.defaultSyntax)!;
const startFor = (config: MachineConfig) => projectStartSource("Demo", config.id, parseNum(config.programLoad!.address), profileOf(config));

describe("the file a new project starts with", () => {
  it.each(machines.map((config) => [config.id, config] as const))("on the %s, assembles as it stands and puts its program where that machine loads one", (_id, config) => {
    const built = assemble(`${startFor(config)}        NOP\n`, config.defaultSyntax);

    expect(built.errors.map((error) => `${error.line}: ${error.message}`)).toEqual([]);
    expect(built.origin).toBe(parseNum(config.programLoad!.address));
    expect(built.symbols.has("START")).toBe(true);
  });

  it("writes the address as that machine's assembler writes one", () => {
    expect(startFor(machine("trs80-model1"))).toBe("; Demo\n; Machine: trs80-model1\n\n        .ORG    4000h\n\nSTART:\n\n");
    expect(startFor(machine("kim1"))).toContain("        .ORG    $0200\n");
    expect(startFor(machine("altair8800"))).toContain("        ORG    0000H\n");
    expect(startFor(machine("c64"))).toContain("        .ORG    $C000\n");
    expect(startFor(machine("et3400"))).toContain("        ORG    $0000\n");
  });
});

describe("a project started on the machine in use", () => {
  beforeEach(() => {
    localStorage.clear();
    useProjectStore.setState({ projects: [], activeProjectId: null, activeFileName: null, hydrated: true });
  });

  it("starts where that machine loads a program, and is open in the editor", () => {
    useEditorStore.setState({ machineId: "kim1", cpu: "m6502", syntaxVariant: "m6502-standard", loadAddress: "0x0200" });

    const id = startProject("Blinker");

    const project = useProjectStore.getState().projects.find((p) => p.id === id)!;
    expect(project).toMatchObject({ name: "Blinker", machineId: "kim1", mainFile: "main.asm" });
    // A label needs no colon in this assembler's hand, so it is given none.
    expect(project.files[0]!.content).toBe("; Blinker\n; Machine: kim1\n\n        .ORG    $0200\n\nSTART\n\n");
    expect(useEditorStore.getState()).toMatchObject({ fileName: "main.asm", source: project.files[0]!.content });
  });

  it("starts with no origin where the machine's is not one that can be read: none is better than a wrong one", () => {
    useEditorStore.setState({ machineId: "kim1", cpu: "m6502", syntaxVariant: "m6502-standard", loadAddress: "not an address" });

    const id = startProject("Blinker");

    expect(useProjectStore.getState().projects.find((p) => p.id === id)!.files[0]!.content).toBe("; Blinker\n; Machine: kim1\n\nSTART\n\n");
  });
});
