/** @jest-environment node */
import { createHash } from "node:crypto";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { parseWks } from "@/tools/schematics/lib/kicad/wks/parseWks";

describe("the default drawing sheet", () => {
  it("is KiCad's pagelayout_default.kicad_wks byte for byte", () => {
    // SHA-256 of Worksheets/pagelayout_default.kicad_wks at kicad-templates
    // 3ed4538b0f965d821df63a5fffc4441e723cfe7f. A different hash means the
    // text was edited, which the CC-BY-SA notice says it is not.
    const sha256 = createHash("sha256").update(DEFAULT_DRAWING_SHEET, "utf8").digest("hex");
    expect(sha256).toBe("44000434ede65800e444ca1fb4bdcb40b6f38355d1c58589d1a89fb8f81e00a6");
  });

  it("parses into the frame and title block every sheet is drawn with", () => {
    const sheet = parseWks(DEFAULT_DRAWING_SHEET);
    expect(sheet.items.some((item) => item.kind === "rect")).toBe(true);
    expect(sheet.items.some((item) => item.kind === "text")).toBe(true);
  });
});
