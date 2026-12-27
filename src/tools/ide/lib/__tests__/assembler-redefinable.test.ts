/**
 * A name whose value may be given again: SET in Intel's 8080 and 8085
 * assemblers, DEFL in the Z80's.
 *
 * The 8080's completion offers SET as a directive, and the assembler took it
 * for an instruction it did not know. On a Z80 SET is an instruction, a bit
 * set, so each spelling is its own syntaxes' only.
 */
import { assemble } from "@/tools/ide/lib/assembler-service";
import { convert } from "@/tools/ide/lib/core/converter/converter";
import { registerAllCpus } from "@/tools/ide/lib/cpu/register-all";

registerAllCpus();

type Variant = Parameters<typeof assemble>[1];
const build = (lines: string[], variant: Variant) => {
  const result = assemble([...lines, ""].join("\n"), variant);
  const said = (severity: string) => result.errors.filter((error) => error.severity === severity).map((error) => `${error.line}: ${error.message}`);
  return { bytes: [...result.binary], errors: said("error"), warnings: said("warning"), symbols: result.symbols };
};

describe.each(["i8080-intel", "i8085-intel"] as const)("SET in %s", (variant) => {
  it("gives a name a value, and each line below uses the value it has by then", () => {
    const { bytes, errors, warnings } = build(["COUNT SET 5", "  MVI A,COUNT", "COUNT SET 6", "  MVI A,COUNT"], variant);

    expect({ errors, warnings }).toEqual({ errors: [], warnings: [] });
    expect(bytes).toEqual([0x3e, 5, 0x3e, 6]);
  });

  it("is written with the label's colon too", () => {
    expect(build(["COUNT: SET 7", "  MVI A,COUNT"], variant)).toMatchObject({ bytes: [0x3e, 7], errors: [] });
  });

  it("may be given from its own value", () => {
    expect(build(["STEP SET 1", "STEP SET STEP+1", "STEP SET STEP+1", "  MVI A,STEP"], variant)).toMatchObject({ bytes: [0x3e, 3], errors: [], warnings: [] });
  });

  it("leaves the name with its last value in the symbol table", () => {
    expect(build(["COUNT SET 5", "COUNT SET 9"], variant).symbols.get("COUNT")).toBe(9);
  });

  it("is not an EQU, which still says when a name is defined twice", () => {
    expect(build(["COUNT EQU 5", "COUNT EQU 6", "  MVI A,COUNT"], variant).warnings).toEqual([expect.stringMatching(/^2: COUNT is defined twice/)]);
  });

  it("needs its name and its value", () => {
    expect(build(["  SET 5"], variant).errors.length).toBeGreaterThan(0);
    expect(build(["COUNT SET"], variant).errors.length).toBeGreaterThan(0);
  });
});

describe("on a Z80", () => {
  it("SET stays the instruction it is there", () => {
    expect(build(["  SET 3,A"], "z80-zilog")).toMatchObject({ bytes: [0xcb, 0xdf], errors: [] });
  });

  it("SET does not give a name a value", () => {
    expect(build(["COUNT SET 5", "  LD A,COUNT"], "z80-zilog").errors.length).toBeGreaterThan(0);
  });

  it("DEFL gives a name a value that may be given again", () => {
    const { bytes, errors, warnings } = build(["COUNT DEFL 5", "  LD A,COUNT", "COUNT DEFL 6", "  LD A,COUNT"], "z80-zilog");

    expect({ errors, warnings }).toEqual({ errors: [], warnings: [] });
    expect(bytes).toEqual([0x3e, 5, 0x3e, 6]);
  });
});

describe("DEFL where it is not the syntax's", () => {
  it("is not a directive of the 8080's", () => {
    expect(build(["COUNT DEFL 5"], "i8080-intel").errors.length).toBeGreaterThan(0);
  });
});

describe("in the Assembly Converter", () => {
  const converted = (lines: string[], fromVariant: Variant, toVariant: Variant) => convert({ source: [...lines, ""].join("\n"), fromVariant, toVariant });

  it("becomes the other CPU's directive, in a source that assembles to the same bytes", () => {
    const toZ80 = converted(["COUNT SET 5", "  MVI A,COUNT", "COUNT SET 6", "  MVI A,COUNT"], "i8080-intel", "z80-zilog");
    expect(toZ80.errors).toEqual([]);
    expect(toZ80.output).toMatch(/DEFL 5/);
    expect(toZ80.output).not.toMatch(/SET/);
    expect(build(toZ80.output.split("\n"), "z80-zilog")).toMatchObject({ bytes: [0x3e, 5, 0x3e, 6], errors: [] });

    const to8080 = converted(["COUNT DEFL 5", "  LD A,COUNT", "COUNT DEFL 6", "  LD A,COUNT"], "z80-zilog", "i8080-intel");
    expect(to8080.errors).toEqual([]);
    expect(to8080.output).not.toMatch(/DEFL/);
    expect(build(to8080.output.split("\n"), "i8080-intel")).toMatchObject({ bytes: [0x3e, 5, 0x3e, 6], errors: [] });
  });

  it("stays SET between the 8080 and the 8085", () => {
    expect(converted(["COUNT SET 5"], "i8080-intel", "i8085-intel").output).toMatch(/SET 5/);
  });
});
