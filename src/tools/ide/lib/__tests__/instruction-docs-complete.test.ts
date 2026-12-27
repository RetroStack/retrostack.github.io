/**
 * Every instruction a CPU has is in its documentation.
 *
 * The docs feed the editor's hover, its completion and the Instructions
 * panel. The 6800's covered 47 of its 107 mnemonics, the 8080's had four of
 * its twelve conditional jumps and none of its conditional calls and returns,
 * and the 8085 had no word on RIM and SIM.
 */
import { BY_MNEMONIC, instructionBytes } from "@/tools/ide/lib/cpu/m6800/spec";
import { cpuDefinition as m6800 } from "@/tools/ide/lib/cpu/m6800";
import { cpuDefinition as i8080 } from "@/tools/ide/lib/cpu/i8080";
import { cpuDefinition as i8085 } from "@/tools/ide/lib/cpu/i8085";
import { disassemble8080 } from "@/tools/ide/lib/cpu/i8080/disassembler";
import type { CpuDefinition } from "@/tools/ide/lib/types/cpu-definition";

/** The mnemonics the 8080's own decoder knows: one opcode at a time, with zeros after it. */
function decoded(is8085: boolean, knows: (mnemonic: string) => boolean): string[] {
  const found = new Set<string>();
  for (let opcode = 0; opcode < 256; opcode++) {
    const [line] = disassemble8080(0, 1, (address) => (address === 0 ? opcode : 0), is8085);
    const mnemonic = line!.mnemonic.split(/\s/)[0]!.toUpperCase();
    if (knows(mnemonic)) found.add(mnemonic);
  }
  return [...found].sort();
}
const knownTo = (cpu: CpuDefinition) => {
  const table = cpu.createOpcodeTable();
  return (mnemonic: string) => table.knowsMnemonic(mnemonic);
};
const keywords = (cpu: CpuDefinition) => new Set((cpu.monacoLanguage as { keywords: string[] }).keywords);
/** The lowest and the highest number written in a doc's cycles or bytes: "2-5", "9 / 8", "9+". */
const span = (text: string) => {
  const numbers = (text.match(/\d+/g) ?? []).map(Number);
  return [Math.min(...numbers), Math.max(...numbers)];
};

describe("the 6800's instruction docs", () => {
  const mnemonics = [...BY_MNEMONIC.keys()];

  it("have every mnemonic of the CPU", () => {
    expect(mnemonics).toHaveLength(107);
    expect(mnemonics.filter((mnemonic) => !m6800.instructionDocs![mnemonic])).toEqual([]);
  });

  it("say of each how long it is and how long it takes, as the instruction set has it", () => {
    const wrong: string[] = [];
    for (const mnemonic of mnemonics) {
      const doc = m6800.instructionDocs![mnemonic];
      if (!doc) continue;
      const forms = BY_MNEMONIC.get(mnemonic)!;
      const cycles = forms.map((form) => form.cycles);
      const bytes = forms.map((form) => instructionBytes(form.mode));
      // One that says neither is wrong too: an empty text has no numbers in it.
      if (String(span(doc.cycles ?? "")) !== String([Math.min(...cycles), Math.max(...cycles)])) wrong.push(`${mnemonic} cycles ${doc.cycles}`);
      if (String(span(doc.bytes ?? "")) !== String([Math.min(...bytes), Math.max(...bytes)])) wrong.push(`${mnemonic} bytes ${doc.bytes}`);
    }
    expect(wrong).toEqual([]);
  });

  it("are each under their own mnemonic, with its syntax and an example that uses it", () => {
    for (const [key, doc] of Object.entries(m6800.instructionDocs!)) {
      expect(doc.mnemonic).toBe(key);
      expect(doc.syntax.startsWith(key)).toBe(true);
      expect(doc.example?.startsWith(key)).toBe(true);
      expect(doc.description.length).toBeGreaterThan(10);
    }
  });

  it("are of instructions the editor colours as instructions", () => {
    expect(mnemonics.filter((mnemonic) => !keywords(m6800).has(mnemonic))).toEqual([]);
  });
});

describe("the 8080's instruction docs", () => {
  it("have every mnemonic its decoder gives and its assembler takes", () => {
    const mnemonics = decoded(false, knownTo(i8080));

    // The conditional jumps, calls and returns among them: eight conditions of each.
    expect(mnemonics).toEqual(expect.arrayContaining(["JPO", "JPE", "JP", "JM", "CNZ", "CZ", "CNC", "CC", "CPO", "CPE", "CP", "CM", "RNZ", "RZ", "RNC", "RC", "RPO", "RPE", "RP", "RM"]));
    expect(mnemonics.filter((mnemonic) => !i8080.instructionDocs![mnemonic])).toEqual([]);
  });

  it("are each under their own mnemonic", () => {
    for (const [key, doc] of Object.entries(i8080.instructionDocs!)) {
      expect(doc.mnemonic).toBe(key);
      expect(doc.syntax.startsWith(key)).toBe(true);
    }
  });

  it("do not have the 8085's two instructions, which an 8080 does not", () => {
    expect(Object.keys(i8080.instructionDocs!)).not.toEqual(expect.arrayContaining(["RIM"]));
    expect(i8080.instructionDocs!.SIM).toBeUndefined();
  });
});

describe("the 8085's instruction docs", () => {
  it("have every mnemonic its decoder gives and its assembler takes, RIM and SIM among them", () => {
    const mnemonics = decoded(true, knownTo(i8085));

    expect(mnemonics).toEqual(expect.arrayContaining(["RIM", "SIM"]));
    expect(mnemonics.filter((mnemonic) => !i8085.instructionDocs![mnemonic])).toEqual([]);
  });

  it("say what RIM and SIM do with the accumulator", () => {
    expect(i8085.instructionDocs!.RIM).toMatchObject({ mnemonic: "RIM", syntax: "RIM", bytes: "1", description: expect.stringMatching(/interrupt mask/i) });
    expect(i8085.instructionDocs!.SIM).toMatchObject({ mnemonic: "SIM", syntax: "SIM", bytes: "1", description: expect.stringMatching(/interrupt mask/i) });
  });

  it("have everything the 8080's have", () => {
    for (const mnemonic of Object.keys(i8080.instructionDocs!)) expect(i8085.instructionDocs![mnemonic]).toBe(i8080.instructionDocs![mnemonic]);
  });
});
