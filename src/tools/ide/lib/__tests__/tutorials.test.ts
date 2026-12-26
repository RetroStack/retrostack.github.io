/**
 * The tutorials, and the processors they are written for.
 *
 * There were two, both for the Z80, and Load into Editor put their code into
 * whatever machine was up: on a 6502, a 6800 or an 8080 it failed to
 * assemble, with nothing to say why. The README promised tutorials for each
 * architecture.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { assemble } from "@/tools/ide/lib/assembler-service";
import { TUTORIALS, tutorialCpuName, tutorialFits } from "@/tools/ide/lib/tutorials";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const machine = (id: string) => JSON.parse(readFileSync(path.join(process.cwd(), "src/tools/ide/lib/machines", `${id}.json`), "utf8")) as MachineConfig;
const byId = (id: string) => TUTORIALS.find((tutorial) => tutorial.id === id)!;

describe("the tutorials", () => {
  it("are there for each family of processor the machines have", () => {
    expect([...new Set(TUTORIALS.map((tutorial) => tutorial.cpu))].sort()).toEqual(["i8080", "m6502", "m6800", "z80"]);
  });

  it("each say which machine they are written on, and it is one with that processor", () => {
    for (const tutorial of TUTORIALS) {
      const written = machine(tutorial.machine);
      expect([tutorial.id, tutorialFits(tutorial, written.cpu)]).toEqual([tutorial.id, true]);
    }
  });

  it.each(TUTORIALS.flatMap((tutorial) => tutorial.steps.flatMap((step, index) => (step.code === undefined ? [] : [[tutorial.id, index, tutorial.machine, step.code] as const]))))(
    "%s, step %i: its code assembles on the %s",
    (_id, _index, machineId, code) => {
      const built = assemble(code, machine(machineId).defaultSyntax);

      expect(built.errors.map((error) => `${error.line}: ${error.message}`)).toEqual([]);
      expect(built.binary.length).toBeGreaterThan(0);
    },
  );

  it.each([
    ["lamps-8080", "altair8800"],
    ["count-6502", "kim1"],
    ["count-6800", "et3400"],
  ])("%s is built from the %s's own example: the program it ends on is that one", (id, machineId) => {
    const example = machine(machineId).examples![0]!.source;

    expect(byId(id).steps.map((step) => step.code)).toContain(example);
  });

  it("have a first step that explains before it shows code, or shows code a newcomer can read whole", () => {
    for (const tutorial of TUTORIALS) expect(tutorial.steps[0]!.text.length).toBeGreaterThan(60);
  });
});

describe("whether a tutorial fits the processor in use", () => {
  it("does on its own processor, and not on another", () => {
    expect(tutorialFits(byId("hello-z80"), "z80")).toBe(true);
    expect(tutorialFits(byId("hello-z80"), "m6502")).toBe(false);
    expect(tutorialFits(byId("count-6502"), "z80")).toBe(false);
    expect(tutorialFits(byId("count-6800"), "m6800")).toBe(true);
    expect(tutorialFits(byId("count-6800"), "m6502")).toBe(false);
  });

  it("does on a processor that runs its processor's code: an 8085 an 8080's, a 6510 a 6502's", () => {
    expect(tutorialFits(byId("lamps-8080"), "i8080")).toBe(true);
    expect(tutorialFits(byId("lamps-8080"), "i8085")).toBe(true);
    expect(tutorialFits(byId("count-6502"), "m6510")).toBe(true);
  });

  it("names the processor as its maker did", () => {
    expect(TUTORIALS.map((tutorial) => [tutorial.cpu, tutorialCpuName(tutorial)]).filter(([cpu], i, all) => all.findIndex(([c]) => c === cpu) === i)).toEqual(
      expect.arrayContaining([
        ["z80", "Zilog Z80"],
        ["i8080", "Intel 8080"],
        ["m6502", "MOS 6502"],
        ["m6800", "Motorola 6800"],
      ]),
    );
  });
});
