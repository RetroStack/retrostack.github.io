import { parseAssembly } from "../assembly";
import { toAssembly } from "@/tools/binary-editor/lib/export/assembly";

describe("parseAssembly", () => {
  it("ignores whole-line and trailing * comments", () => {
    const source = ["* ROM image", "rom:", "    dc.b $01,$02  * first two bytes", "    dc.b $03", "* done"].join("\n");
    const result = parseAssembly(source);

    expect(result.data).toEqual(new Uint8Array([1, 2, 3]));
    expect(result.label).toBe("rom");
    expect(result.warnings).toEqual([]);
  });

  it("re-imports a Motorola export with comments byte for byte", () => {
    const rom = Uint8Array.from({ length: 40 }, (_, i) => (i * 37) & 0xff);
    const source = toAssembly(rom, { syntax: "motorola", includeComments: true, bytesPerLine: 16, label: "rom" });
    const result = parseAssembly(source);

    expect(result.data).toEqual(rom);
    expect(result.warnings).toEqual([]);
  });
});

/*
 * Motorola sources. FDB is the 6800 and 6809 word directive, and those are
 * big-endian machines: its words were written low byte first. And their
 * labels stand in the first column without a colon, which made the whole line
 * unrecognisable: it was dropped without a word, and everything after it sat
 * that many bytes too early.
 */
describe("parseAssembly on Motorola sources", () => {
  const bytes = (source: string) => Array.from(parseAssembly(source).data);

  it("writes FDB words high byte first, as dc.w, and the Intel directives low byte first", () => {
    expect(bytes("    fdb $1234,$ABCD")).toEqual([0x12, 0x34, 0xab, 0xcd]);
    expect(bytes("    FDB $1234")).toEqual([0x12, 0x34]);
    expect(bytes("    dc.w $1234")).toEqual([0x12, 0x34]);
    expect(bytes("    .word $1234")).toEqual([0x34, 0x12]);
    expect(bytes("    dw 1234h")).toEqual([0x34, 0x12]);
    expect(bytes("    defw $1234")).toEqual([0x34, 0x12]);
  });

  it("reads the directive after a label that has no colon", () => {
    const result = parseAssembly(["TABLE   FCB $01,$02", "        FCB $03", "WORDS   FDB $0405", "        FCB $06"].join("\n"));

    expect(Array.from(result.data)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(result.label).toBe("TABLE");
    expect(result.warnings).toEqual([]);
  });

  it("takes such a label in front of the other directives too", () => {
    expect(bytes("msg db 'Hi', 0")).toEqual([0x48, 0x69, 0]);
    expect(bytes('text .ascii "ok"')).toEqual([0x6f, 0x6b]);
  });
});

/*
 * A negative number was made a byte as soon as it was read, so as a word -1
 * came out as 00FF. It is a number until the directive says how wide it is.
 */
describe("parseAssembly on negative numbers", () => {
  const bytes = (source: string) => Array.from(parseAssembly(source).data);

  it("fills a word with a negative number's sign", () => {
    expect(bytes("    .word -1")).toEqual([0xff, 0xff]);
    expect(bytes("    .word -2")).toEqual([0xfe, 0xff]);
    expect(bytes("    dc.w -2")).toEqual([0xff, 0xfe]);
    expect(bytes("    fdb -256")).toEqual([0xff, 0x00]);
  });

  it("keeps a byte's negative number a byte", () => {
    expect(bytes("    .byte -1, -128, 127")).toEqual([0xff, 0x80, 0x7f]);
  });
});

/*
 * A comment starts at its mark outside a string. Everything from the first
 * semicolon was cut, wherever it stood, so a string with one in it lost its
 * closing quote and the line gave a warning in place of its bytes.
 */
describe("parseAssembly on comment marks inside strings", () => {
  const text = (source: string) => String.fromCharCode(...parseAssembly(source).data);

  it("keeps a semicolon, a hash, two slashes or an asterisk that a string holds", () => {
    expect(text('    .ascii "a;b"')).toBe("a;b");
    expect(text('    db "x#y", "p//q"')).toBe("x#yp//q");
    expect(text('    dc.b "a *b"')).toBe("a *b");
    expect(Array.from(parseAssembly("    .byte ';', 1").data)).toEqual([0x3b, 1]);
  });

  it("still cuts the comment that follows the string", () => {
    const result = parseAssembly('    .ascii "a;b" ; the separator\n    db "c" // and one more\n    dc.b "d"  * last');

    expect(String.fromCharCode(...result.data)).toBe("a;bcd");
    expect(result.warnings).toEqual([]);
  });
});

/*
 * A line that is no data directive holds no bytes for this importer. It was
 * passed over in silence, so a source that was only half understood imported
 * as if it were whole.
 */
describe("parseAssembly on lines it does not read", () => {
  it("says which lines it skipped, and reads the rest", () => {
    const result = parseAssembly(["start:", "    lda #$10", "    .byte 1, 2", "    jsr $ffd2", "    .byte 3"].join("\n"));

    expect(Array.from(result.data)).toEqual([1, 2, 3]);
    expect(result.warnings).toEqual(["Line 2: skipped, not a data directive: lda #$10", "Line 4: skipped, not a data directive: jsr $ffd2"]);
  });

  it("has nothing to say of a symbol's definition or an origin, which hold no bytes", () => {
    const result = parseAssembly(["        org $8000", "SIZE    equ 4", "COUNT = 2", "    .equ LIMIT, 8", "rom:", "    db 1,2,3,4", "rom_size equ $ - rom"].join("\n"));

    expect(Array.from(result.data)).toEqual([1, 2, 3, 4]);
    expect(result.warnings).toEqual([]);
  });

  it("re-imports its own export in every syntax without a warning", () => {
    const rom = Uint8Array.from({ length: 40 }, (_, i) => (i * 37) & 0xff);
    for (const syntax of ["generic", "intel", "motorola", "6502", "z80"] as const) {
      const result = parseAssembly(toAssembly(rom, { syntax, includeComments: true, includeSize: true, bytesPerLine: 16, label: "rom" }));

      expect({ syntax, data: Array.from(result.data), warnings: result.warnings }).toEqual({ syntax, data: Array.from(rom), warnings: [] });
    }
  });

  it("names the first twenty skipped lines and counts the rest", () => {
    const code = Array.from({ length: 25 }, (_, i) => `    nop ${i}`);
    const result = parseAssembly([...code, "    .byte 1"].join("\n"));

    expect(result.warnings).toHaveLength(21);
    expect(result.warnings[19]).toBe("Line 20: skipped, not a data directive: nop 19");
    expect(result.warnings[20]).toBe("5 more lines were skipped for the same reason.");
  });
});

