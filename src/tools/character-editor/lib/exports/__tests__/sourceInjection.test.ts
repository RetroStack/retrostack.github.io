/**
 * Text from a link that ends up in source the user compiles.
 *
 * The export wizard's settings travel in its URL, and a shared set carries
 * its name. Both went into the generated C header and assembly file as they
 * were: an array name with a line break in it, or a set called
 * "x *\/ system(...)", planted live code in a file that looks generated.
 */
import { exportToCombinedAssembly, exportToCombinedCHeader } from "@/tools/character-editor/lib/exports/sourceCodeMulti";
import { commentSafe, toAsmLabel, toCIdentifier } from "@/tools/character-editor/lib/exports/types";
import { deserializeFormatOptions, serializeFormatOptions } from "@/tools/character-editor/lib/exports/urlSerialization";
import type { SourceCodeFormatOptions } from "@/tools/character-editor/lib/exports/wizardTypes";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSet } from "@/tools/character-editor/lib/types";

const INJECTED_C = 'X[1] = {0};\n#include "/etc/passwd"\nint main(void) { return system("id"); }\nconst unsigned char Y';
const INJECTED_ASM = "x:\n    jmp $c000\ny";

const options = (change: { arrayName?: string; labelName?: string; directive?: string } = {}): SourceCodeFormatOptions => ({
  format: "source-code",
  language: "c-header",
  padding: "right",
  bitDirection: "msb",
  byteOrder: "big",
  cHeaderOptions: { arrayName: change.arrayName ?? "CHARSET", includeGuards: true, includeComments: true, bytesPerLine: 8 },
  assemblyOptions: {
    labelName: change.labelName ?? "charset",
    directive: (change.directive ?? ".byte") as SourceCodeFormatOptions["assemblyOptions"]["directive"],
    useHex: true,
    includeComments: true,
    bytesPerLine: 8,
  },
  multiRomOutput: "combined",
});

const set = (name: string): CharacterSet => ({
  metadata: { id: "s", name, description: "", source: "", manufacturer: "", system: "", chip: "", locale: "", createdAt: 0, updatedAt: 0, isBuiltIn: false },
  config: createMockConfig({ width: 8, height: 8 }),
  characters: createMockCharacters(2, 8, 8, ["checkerboard"]),
});

/** The options as the wizard reads them back out of a link. */
const fromLink = (written: SourceCodeFormatOptions) => deserializeFormatOptions(serializeFormatOptions(written), "source-code") as SourceCodeFormatOptions;

/** Lines of a C file that are code: not blank, and not inside or starting a comment. */
function codeLines(source: string): string[] {
  const code: string[] = [];
  let inComment = false;
  for (const line of source.split("\n")) {
    const text = line.trim();
    if (inComment) {
      if (text.includes("*/")) inComment = false;
      continue;
    }
    if (text.startsWith("/*")) {
      if (!text.includes("*/")) inComment = true;
      continue;
    }
    if (text && !text.startsWith("//")) code.push(text);
  }
  return code;
}

describe("names for generated source", () => {
  it("become identifiers, with their case kept", () => {
    expect(toCIdentifier("My Charset-2024")).toBe("My_Charset_2024");
    expect(toCIdentifier("8x8 font")).toBe("_8x8_font");
    expect(toCIdentifier(INJECTED_C)).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
    expect(toAsmLabel("PET font!")).toBe("PET_font_");
    expect(toAsmLabel(INJECTED_ASM)).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
  });

  it("leave a name that already is an identifier alone", () => {
    expect(toCIdentifier("MY_CHARSET")).toBe("MY_CHARSET");
    expect(toAsmLabel("charset_2")).toBe("charset_2");
  });
});

describe("text for a comment in generated source", () => {
  it("cannot end the comment or start a new line", () => {
    expect(commentSafe("PET */ int x; /*")).not.toContain("*/");
    expect(commentSafe("one\ntwo\r\nthree\u2028four\u2029five")).toBe("one two three four five");
    expect(commentSafe("plain name")).toBe("plain name");
  });
});

describe("export settings read from a link", () => {
  it("give an array name that is an identifier, whatever the link said", () => {
    const read = fromLink(options({ arrayName: INJECTED_C }));

    expect(read.cHeaderOptions.arrayName).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
  });

  it("give a label that is an identifier, whatever the link said", () => {
    const read = fromLink(options({ labelName: INJECTED_ASM }));

    expect(read.assemblyOptions.labelName).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
  });

  it("give a directive the wizard offers, whatever the link said", () => {
    expect(fromLink(options({ directive: ".byte 0\n    jmp $c000\n    .byte" })).assemblyOptions.directive).toBe(".byte");
    for (const offered of [".byte", "db", ".db", "DC.B"]) {
      expect(fromLink(options({ directive: offered })).assemblyOptions.directive).toBe(offered);
    }
  });

  it("keep the names a user chose, as they chose them", () => {
    const read = fromLink(options({ arrayName: "MyFont_8x8", labelName: "petFont" }));

    expect(read.cHeaderOptions.arrayName).toBe("MyFont_8x8");
    expect(read.assemblyOptions.labelName).toBe("petFont");
  });
});

describe("the C header written from a link's settings and a shared set", () => {
  it("holds no line of code the link wrote", () => {
    const source = exportToCombinedCHeader([set("PET font")], fromLink(options({ arrayName: INJECTED_C })));

    expect(source).not.toContain("#include \"/etc/passwd\"");
    expect(source).not.toContain("system(");
    expect(codeLines(source).filter((line) => line.startsWith("#include"))).toEqual(["#include <stdint.h>"].filter((line) => source.includes(line)));
  });

  it("keeps a set's name inside its comment, though the name tries to end it", () => {
    const hostile = 'PET */\n#include "/etc/passwd"\nint main(void) { return system("id"); }\n/*';
    const source = exportToCombinedCHeader([set(hostile)], options());

    // The name is there to read, and none of it is code.
    expect(source).toContain("PET");
    expect(codeLines(source).some((line) => line.includes("passwd") || line.includes("system("))).toBe(false);
  });
});

describe("the assembly file written from a link's settings and a shared set", () => {
  const asm = (written: SourceCodeFormatOptions, name = "PET font") => exportToCombinedAssembly([set(name)], { ...written, language: "assembly" });
  /** Lines that are not blank and not a comment. */
  const code = (source: string) => source.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith(";"));

  /** Whether any line of code is the instruction, and not a name that merely spells it. */
  const jumps = (source: string) => code(source).some((line) => /^jmp\b/i.test(line));

  it("holds no instruction the link wrote in a label", () => {
    const source = asm(fromLink(options({ labelName: INJECTED_ASM })));

    expect(jumps(source)).toBe(false);
    // What is left of it is one label, on one line.
    expect(code(source)[0]).toMatch(/^[A-Za-z_][A-Za-z0-9_]*:$/);
  });

  it("holds no instruction the link wrote in a directive", () => {
    const source = asm(fromLink(options({ directive: ".byte 0\n    jmp $c000\n    .byte" })));

    expect(jumps(source)).toBe(false);
  });

  it("does not let a label that reached the generator some other way start a line either", () => {
    // Not through a link: the generator itself never writes a line break out of a name.
    const source = asm(options({ labelName: INJECTED_ASM, directive: ".byte 0\n    jmp $c000\n    .byte" }));

    expect(jumps(source)).toBe(false);
  });

  it("keeps a set's name inside its comment, though the name has line breaks", () => {
    const source = asm(options(), "PET\n    jmp $c000\r\n    rts");

    expect(source).toContain("PET");
    expect(code(source).some((line) => /^(jmp|rts)\b/i.test(line))).toBe(false);
  });
});
