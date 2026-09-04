/**
 * The assembly writer.
 *
 * Assertions are on the emitted source, minus the `Generated:` line, which
 * carries a timestamp and would make every expectation time-dependent.
 */
import { toAssembly } from "../assembly";

const DATA = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);

/** The emitted source without its timestamp line. */
function source(text: string): string[] {
  return text
    .trim()
    .split("\n")
    .filter((line) => !line.includes("Generated:"));
}

/** The line carrying the byte directive. */
function dataLine(text: string): string {
  return source(text).find((line) => /0x|0[0-9A-F]{2}h|\$|%|\d/.test(line) && !line.startsWith(";") && !line.startsWith("*") && line.trim().length > 0 && !line.includes(":") && !line.includes("size"))!.trim();
}

describe("syntax variants", () => {
  it.each([
    ["generic", ".byte 0xDE, 0xAD, 0xBE, 0xEF"],
    ["intel", "db 0DEh, 0ADh, 0BEh, 0EFh"],
    ["motorola", "dc.b $DE, $AD, $BE, $EF"],
  ] as const)("%s uses its own directive and hex style", (syntax, expected) => {
    expect(dataLine(toAssembly(DATA, { syntax, bytesPerLine: 4 }))).toContain(expected);
  });

  it.each(["6502", "z80"] as const)("%s emits a directive rather than nothing", (syntax) => {
    // Both are in the syntax union; a missing entry in the directive table
    // would emit the string "undefined" into the source rather than fail.
    const line = dataLine(toAssembly(DATA, { syntax, bytesPerLine: 4 }));
    expect(line).not.toContain("undefined");
    expect(line.length).toBeGreaterThan(0);
  });

  it("comments with a star for motorola and a semicolon elsewhere", () => {
    expect(source(toAssembly(DATA, { syntax: "motorola" }))[0].startsWith("*")).toBe(true);
    expect(source(toAssembly(DATA, { syntax: "generic" }))[0].startsWith(";")).toBe(true);
  });

  it("closes with the syntax's own size expression", () => {
    expect(toAssembly(DATA, { syntax: "generic" })).toContain("data_size = * - data");
    expect(toAssembly(DATA, { syntax: "intel" })).toContain("data_size equ $ - data");
    expect(toAssembly(DATA, { syntax: "motorola" })).toContain("data_size equ *-data");
  });
});

describe("number formats", () => {
  it("writes hex by default", () => {
    expect(dataLine(toAssembly(DATA, { bytesPerLine: 4 }))).toContain("0xDE");
  });

  it("writes decimal on request", () => {
    expect(dataLine(toAssembly(DATA, { numberFormat: "decimal", bytesPerLine: 4 }))).toContain(
      "222, 173, 190, 239",
    );
  });

  it("writes eight-digit binary on request", () => {
    expect(dataLine(toAssembly(DATA, { numberFormat: "binary", bytesPerLine: 4 }))).toContain(
      "%11011110",
    );
  });

  it.each([
    ["$", "$DE"],
    ["0x", "0xDE"],
    ["h", "DEh"],
    ["0", "0DEh"],
    ["#", "#$DE"],
  ] as const)("honours the %s hex prefix", (hexPrefix, expected) => {
    expect(dataLine(toAssembly(DATA, { hexPrefix, bytesPerLine: 4 }))).toContain(expected);
  });

  it("lowercases the hex digits when asked", () => {
    expect(dataLine(toAssembly(DATA, { uppercase: false, bytesPerLine: 4 }))).toContain("0xde");
  });
});

describe("layout", () => {
  it("labels the block with the given name", () => {
    const text = toAssembly(DATA, { label: "charset" });
    expect(text).toContain("charset:");
    expect(text).toContain("charset_size");
  });

  it("wraps at the requested width", () => {
    const wide = source(toAssembly(new Uint8Array(8), { bytesPerLine: 2, includeComments: false }));
    expect(wide.filter((line) => line.includes(".byte"))).toHaveLength(4);
  });

  it("clamps a width below one up to one", () => {
    const emitted = source(toAssembly(DATA, { bytesPerLine: 0, includeComments: false }));
    expect(emitted.filter((line) => line.includes(".byte"))).toHaveLength(4);
  });

  it("annotates each line with its address range", () => {
    expect(toAssembly(DATA, { bytesPerLine: 2, startAddress: 0x100 })).toContain("0100-0101");
  });

  it("omits the address comments when asked", () => {
    expect(toAssembly(DATA, { includeComments: false })).not.toContain("0000-0003");
  });

  it("omits the size symbol when asked", () => {
    expect(toAssembly(DATA, { includeSize: false })).not.toContain("data_size");
  });

  it("takes a custom comment prefix", () => {
    expect(toAssembly(DATA, { commentPrefix: "//" })).toContain("// Binary data");
  });

  it("still emits a label and a size for empty data", () => {
    const text = toAssembly(new Uint8Array(0));
    expect(text).toContain("data:");
    expect(text).toContain("Size: 0 bytes");
  });
});
