/**
 * The JEDEC file with and without its security fuse.
 *
 * The writer could set the fuse (`*G1`) and nothing reached it: the compile
 * always writes `*G0`. A part programmed with `*G1` cannot be read back, so
 * the fuse is asked for, never the default.
 */
import { compile } from "@/tools/gal/lib/compiler/compile";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { jedecOutput } from "@/tools/gal/lib/jedecOutput";

const RESULT = compile(EXAMPLES[0].code) as CompileResult;

describe("jedecOutput", () => {
  it("is the compile's own text and checksums without the fuse, to the byte", () => {
    expect(jedecOutput(RESULT, false)).toEqual({ text: RESULT.jedecText, fuseChecksum: RESULT.fuseChecksum, fileChecksum: RESULT.fileChecksum });
    expect(RESULT.jedecText).toContain("*G0");
  });

  it("differs with the fuse in the G field and the file's checksum alone", () => {
    const locked = jedecOutput(RESULT, true);
    const [plain, fused] = [RESULT.jedecText.split("\n"), locked.text.split("\n")];

    expect(fused).toHaveLength(plain.length);
    const changed = fused.flatMap((line, index) => (line === plain[index] ? [] : [[plain[index], line]]));
    expect(changed).toEqual([
      ["*G0", "*G1"],
      [RESULT.fileChecksum.toString(16).padStart(4, "0"), locked.fileChecksum.toString(16).padStart(4, "0")],
    ]);
  });

  it("keeps the fuse checksum, which is of the fuses the design programs, and moves the file's by the one character", () => {
    const locked = jedecOutput(RESULT, true);

    expect(locked.fuseChecksum).toBe(RESULT.fuseChecksum);
    // "1" is one more than "0", and the file's checksum is the sum of its characters.
    expect(locked.fileChecksum).toBe((RESULT.fileChecksum + 1) & 0xffff);
  });

  it("does the same for every device family", () => {
    for (const example of EXAMPLES) {
      const result = compile(example.code) as CompileResult;
      expect(jedecOutput(result, true).text.replace("*G1", "*G0").split("\n").slice(0, -1)).toEqual(result.jedecText.split("\n").slice(0, -1));
    }
  });
});
