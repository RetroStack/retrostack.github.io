/**
 * Conditional assembly against the program's own symbols, and what a macro
 * may rename.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";

type Options = Parameters<typeof assemble>[2];
const build = (lines: string[], variant: Parameters<typeof assemble>[1] = "z80-zilog", options?: Options) => {
  const result = assemble([...lines, ""].join("\n"), variant, options);
  return { bytes: [...result.binary], said: result.errors.map((error) => `${error.severity} ${error.line}: ${error.message}`) };
};

const NOP = 0x00;
const HALT = 0x76;

describe("IF", () => {
  it("sees a constant the program defined above it", () => {
    // Only the machine's own symbols were looked at. DEBUG EQU 1 was not one
    // of them, so the block was left out, and nothing said so.
    expect(build(["DEBUG: EQU 1", "  IF DEBUG", "  NOP", "  ENDIF", "  HALT"])).toEqual({ bytes: [NOP, HALT], said: [] });
  });

  it("leaves the block out when the constant is zero, and takes the ELSE", () => {
    expect(build(["DEBUG: EQU 0", "  IF DEBUG", "  NOP", "  ELSE", "  HALT", "  ENDIF"])).toEqual({ bytes: [HALT], said: [] });
  });

  it("reads the constant in any of the ways a number is written, and through another constant", () => {
    for (const value of ["10H", "$10", "0x10", "16", "%1", "LEVEL"]) {
      expect([value, build(["LEVEL: EQU 3", `ON: EQU ${value}`, "  IF ON", "  NOP", "  ENDIF"])]).toEqual([value, { bytes: [NOP], said: [] }]);
    }
  });

  it("is not case sensitive about the name, as the assembler is not", () => {
    expect(build(["Debug: EQU 1", "  IF DEBUG", "  NOP", "  ENDIF"]).bytes).toEqual([NOP]);
  });

  it("still sees the machine's own symbols", () => {
    expect(build(["  IF RAMSTART", "  NOP", "  ENDIF"], "z80-zilog", { defines: { RAMSTART: "0x4000" } })).toEqual({ bytes: [NOP], said: [] });
  });

  it("says so when it names something that has no value yet, on the line it is on", () => {
    // Defined below is not defined yet: the assembler reads conditions as it goes.
    const { bytes, said } = build(["  NOP", "  IF LATER", "  NOP", "  ENDIF", "LATER: EQU 1", "  IF NOWHERE", "  NOP", "  ENDIF"]);

    expect(bytes).toEqual([NOP]);
    expect(said).toEqual([expect.stringMatching(/^warning 2: .*LATER.*left out/), expect.stringMatching(/^warning 6: .*NOWHERE.*left out/)]);
  });

  it("says so when the condition is more than a number or a name", () => {
    const { bytes, said } = build(["DEBUG: EQU 1", "  IF DEBUG+1", "  NOP", "  ENDIF"]);

    expect(bytes).toEqual([]);
    expect(said).toEqual([expect.stringMatching(/^warning 2: .*DEBUG\+1.*left out/)]);
  });

  it("does not count a constant defined in a block that was left out", () => {
    const { bytes, said } = build(["OFF: EQU 0", "  IF OFF", "INNER: EQU 1", "  ENDIF", "  IF INNER", "  NOP", "  ENDIF"]);

    expect(bytes).toEqual([]);
    expect(said).toEqual([expect.stringMatching(/^warning 5: .*INNER/)]);
  });

  it("warns about nothing in a block that is left out anyway", () => {
    expect(build(["OFF: EQU 0", "  IF OFF", "  IF NOWHERE", "  NOP", "  ENDIF", "  ENDIF", "  HALT"])).toEqual({ bytes: [HALT], said: [] });
  });
});

describe("IFDEF and IFNDEF", () => {
  it("see a constant and a label the program defined above them", () => {
    expect(build(["START:", "  NOP", "FLAG: EQU 0", "  IFDEF START", "  NOP", "  ENDIF", "  IFDEF FLAG", "  NOP", "  ENDIF", "  IFDEF NOWHERE", "  HALT", "  ENDIF"])).toEqual({
      bytes: [NOP, NOP, NOP],
      said: [],
    });
  });

  it("guard a definition against being made twice", () => {
    const guarded = ["  IFNDEF COUNT", "COUNT: EQU 2", "  NOP", "  ENDIF"];

    expect(build([...guarded, ...guarded, "  LD A,COUNT"])).toEqual({ bytes: [NOP, 0x3e, 0x02], said: [] });
  });
});

describe("a macro's local labels", () => {
  it("are its own in each expansion, written with a dot or with @@", () => {
    for (const local of [".loop", "@@loop"]) {
      const source = ["DELAY MACRO N", "  LD B,N", `${local}:`, `  DJNZ ${local}`, "  ENDM", "  DELAY 3", "  DELAY 4"];
      expect([local, build(source)]).toEqual([local, { bytes: [0x06, 3, 0x10, 0xfe, 0x06, 4, 0x10, 0xfe], said: [] }]);
    }
  });

  it("are the only dotted names renamed: a directive written with a dot stays one", () => {
    // Every dotted word not on a short list was taken for a local label: .DFB became __M1_DFB, an unknown instruction.
    expect(build(["TWO MACRO", "  .BYTE $41", "  .DFB $42", "  ENDM", "  TWO"], "m6502-standard")).toEqual({ bytes: [0x41, 0x42], said: [] });
    expect(build(["FIVE MACRO", "V .EQ 5", "  LD A,V", "  ENDM", "  FIVE"])).toEqual({ bytes: [0x3e, 5], said: [] });
  });

  it("are not looked for inside quotes", () => {
    // "a.txt" was assembled as "a__M1_txt".
    const text = (written: string) => [...written].map((ch) => ch.charCodeAt(0));

    expect(build(["NAME MACRO", '  DB "a.txt"', '  DB "@@x"', ".txt:", "  JR .txt", "  ENDM", "  NAME"])).toEqual({ bytes: [...text("a.txt"), ...text("@@x"), 0x18, 0xfe], said: [] });
  });
});
