/**
 * A JEDEC file opened to look at: what the page and the agent's tool both
 * get of one, and what a file is refused for before it is read.
 */
import { compile } from "@/tools/gal/lib/compiler/compile";
import { JedecParseError, MAX_JEDEC_CHARS } from "@/tools/gal/lib/compiler/jedecParse";
import type { CompileResult } from "@/tools/gal/lib/compiler/types";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { jedecOutput } from "@/tools/gal/lib/jedecOutput";
import { assertJedecSize, openJedec } from "@/tools/gal/lib/openedJedec";

const GATES = compile(EXAMPLES[0].code) as CompileResult;

describe("openJedec", () => {
  it("gives the design the file's fuses program, under the file's name, with the file as it is", () => {
    const opened = openJedec("gates.jed", GATES.jedecText);

    expect(opened).toMatchObject({ name: "gates.jed", securityFuse: false, note: null });
    expect(opened.design).toMatchObject({ success: true, galType: GATES.galType, mode: GATES.mode, jedecText: GATES.jedecText, fuseChecksum: GATES.fuseChecksum });
    expect(opened.design.jedec).toEqual(GATES.jedec);
  });

  it("says that a file sets its security fuse", () => {
    const locked = jedecOutput(GATES, true).text;

    expect(openJedec("locked.jed", locked)).toMatchObject({ securityFuse: true, note: null });
    // The text is the file's own, not one written again from its fuses.
    expect(openJedec("locked.jed", locked).design.jedecText).toBe(locked);
  });

  it("says where the checksum a file states is not the sum of its fuses, with both", () => {
    const sum = GATES.fuseChecksum.toString(16).toUpperCase().padStart(4, "0");
    const edited = GATES.jedecText.replace(/\*C[0-9a-f]{4}/, "*C0000");

    expect(edited).not.toBe(GATES.jedecText);
    expect(openJedec("edited.jed", edited).note).toBe(`The file states the fuse checksum 0000, and its fuses sum to ${sum}: it was changed after it was written.`);
  });

  it("refuses a file that is no fuse map with what is wrong with it", () => {
    expect(() => openJedec("gates.pld", EXAMPLES[0].code)).toThrow(JedecParseError);
    expect(() => openJedec("gates.pld", EXAMPLES[0].code)).toThrow("The file states no fuse count (QF), so it is not a JEDEC fuse map.");
  });
});

describe("assertJedecSize", () => {
  it("refuses a file by its size alone, so that none of it is read, and lets a file of a file's size through", () => {
    expect(() => assertJedecSize(MAX_JEDEC_CHARS + 1)).toThrow(JedecParseError);
    expect(() => assertJedecSize(MAX_JEDEC_CHARS + 1)).toThrow("The file is too large to be a GAL's JEDEC fuse map.");
    expect(() => assertJedecSize(MAX_JEDEC_CHARS)).not.toThrow();
    expect(() => assertJedecSize(GATES.jedecText.length)).not.toThrow();
  });
});
