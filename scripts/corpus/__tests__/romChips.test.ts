/** @jest-environment node */
import fs from "node:fs";
import { romChipsSource, ROM_CHIPS_PATH } from "../romChips";
import { CORPUS_ROM_CHIPS } from "@/tools/binary-editor/lib/data/corpusRomChips";

/**
 * The ROM picker's corpus list is a generated file. The emitter's text is
 * decided by the list of chips alone, so the committed file can be held to it
 * with no corpus at hand: what is committed must be what the emitter writes
 * for the chips the file holds. An edit by hand fails here, and so does a
 * change to the emitter that was not followed by a re-run.
 */
describe("the committed corpus ROM chips", () => {
  it("are exactly what the emitter writes for them", () => {
    expect(CORPUS_ROM_CHIPS.length).toBeGreaterThan(100);
    expect(fs.readFileSync(ROM_CHIPS_PATH, "utf8")).toBe(romChipsSource(CORPUS_ROM_CHIPS));
  });
});
