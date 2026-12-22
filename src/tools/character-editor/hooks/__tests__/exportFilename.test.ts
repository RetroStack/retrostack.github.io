/**
 * The suggested filename for a ROM export.
 *
 * Two or three ROMs were named by joining the first word of each name, and every
 * TRS-80 character set begins "TRS-80" — so exporting three of them produced
 * `trs-80-trs-80-trs-80.bin`, which is longer than "multi" and says less.
 */
import { generateFilename } from "../useExportWizard";
import type { WizardRomEntry } from "@/tools/character-editor/lib/exports/wizardTypes";

const roms = (...names: string[]) =>
  names.map((name, index) => ({ id: `rom-${index}`, name })) as WizardRomEntry[];

describe("the ROM export filename", () => {
  it("names a single ROM after it", () => {
    expect(generateFilename(roms("TRS-80 Model 1 - CG 2"), "binary")).toBe(
      "trs-80-model-1-cg-2.bin",
    );
  });

  it("does not repeat a family three times", () => {
    // The defect, exactly: three sets that all begin "TRS-80".
    const name = generateFilename(
      roms("TRS-80 Model 1 - CG 2", "TRS-80 Model 3 - CG 5", "TRS-80 Model 4 - CG 8"),
      "binary",
    );

    expect(name).not.toBe("trs-80-trs-80-trs-80.bin");
    expect(name).toBe("trs-80-3.bin");
  });

  it("keeps distinct families as they are", () => {
    expect(generateFilename(roms("TRS-80 Model 1", "Apple II"), "binary")).toBe(
      "trs-80-apple.bin",
    );
  });

  it("falls back to a count past three", () => {
    expect(generateFilename(roms("A one", "B two", "C three", "D four"), "binary")).toBe(
      "multi-rom-4.bin",
    );
  });

  it("takes its extension from the format", () => {
    expect(generateFilename(roms("Apple II"), "png")).toBe("apple-ii.png");
    // A reference sheet is a PNG unless a PDF is asked for. The name said ".pdf", and the file was saved as ".png".
    expect(generateFilename(roms("Apple II"), "reference-sheet")).toBe("apple-ii.png");
    expect(generateFilename(roms("Apple II"), "source-code")).toBe("apple-ii.h");
  });

  it("takes it from what the format builds of several ROMs, too", () => {
    // A PNG sheet to a ROM, which is a zip of them.
    expect(generateFilename(roms("Apple II", "PET"), "reference-sheet")).toMatch(/\.zip$/);
    // One file of both, as those formats start.
    expect(generateFilename(roms("Apple II", "PET"), "png")).toMatch(/\.png$/);
    expect(generateFilename(roms("Apple II", "PET"), "binary")).toMatch(/\.bin$/);
  });

  it("has something to say with no ROMs at all", () => {
    expect(generateFilename([], "binary")).toBe("export");
  });
});
