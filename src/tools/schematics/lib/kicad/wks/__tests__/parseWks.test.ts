/** @jest-environment node */
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { convertLegacyCodes, parseWks, type WksItem } from "@/tools/schematics/lib/kicad/wks/parseWks";

const DEFAULT_SHEET = DEFAULT_DRAWING_SHEET;
const texts = (items: WksItem[]) => items.filter((i): i is Extract<WksItem, { kind: "text" }> => i.kind === "text");

describe("convertLegacyCodes", () => {
  it("maps KiCad 5 % codes to text variables", () => {
    expect(convertLegacyCodes("Id: %S/%N")).toBe("Id: ${#}/${##}");
    expect(convertLegacyCodes("%C0 %C8")).toBe("${COMMENT1} ${COMMENT9}");
    expect(convertLegacyCodes("%K %Z %F %P %Y %T %D %R %L")).toBe(
      "${KICAD_VERSION} ${PAPER} ${FILENAME} ${SHEETPATH} ${COMPANY} ${TITLE} ${ISSUE_DATE} ${REVISION} ${LAYER}",
    );
  });

  it("keeps %% as a percent sign and drops unknown codes like KiCad", () => {
    expect(convertLegacyCodes("100%% %Q done%")).toBe("100%  done");
    expect(convertLegacyCodes("${TITLE}")).toBe("${TITLE}");
  });
});

describe("parseWks", () => {
  it("reads the default KiCad sheet: setup, frames, tick labels and title block", () => {
    const sheet = parseWks(DEFAULT_SHEET);
    expect(sheet.textSize).toEqual([1.5, 1.5]);
    expect([sheet.lineWidth, sheet.textLineWidth]).toEqual([0.15, 0.15]);
    expect(sheet.margins).toEqual({ left: 10, right: 10, top: 10, bottom: 10 });
    expect(sheet.items).toHaveLength(29);
    expect(sheet.items[1]).toMatchObject({
      kind: "rect",
      start: { x: 0, y: 0, corner: "ltcorner" },
      end: { x: 0, y: 0, corner: "rbcorner" },
      repeat: 2,
      increment: [2, 2],
    });
    const all = texts(sheet.items);
    expect(all.map((t) => t.text)).toContain("Id: ${#}/${##}");
    expect(all.find((t) => t.text === "A")).toMatchObject({ hJustify: "center", vJustify: "center", repeat: 100, increment: [0, 50] });
    expect(all.find((t) => t.text.startsWith("Title"))).toMatchObject({ bold: true, italic: true, size: [2, 2] });
    expect(all.find((t) => t.text.startsWith("Date"))).toMatchObject({ hJustify: "left", vJustify: "center", size: [0, 0], pos: { x: 87, y: 6.9, corner: "rbcorner" } });
  });

  it("reads current-format options, rotation, size limits and polygons, and skips bitmaps", () => {
    const sheet = parseWks(`(kicad_wks (version 20231118) (generator "pl_editor")
      (setup (textsize 2 1.8) (linewidth 0.2) (textlinewidth 0.25) (left_margin 5) (right_margin 6) (top_margin 7) (bottom_margin 8))
      (tbtext "\${TITLE}" (pos 10 20 ltcorner) (option page1only) (rotate 90) (maxlen 30) (maxheight 4)
        (font (size 3 2.5) (linewidth 0.3) (bold yes)) (justify right bottom) (incrlabel 2))
      (line (start 1 2) (end 3 4 rtcorner) (option notonpage1) (linewidth 0.5))
      (polygon (pos 5 5 lbcorner) (rotate 45) (pts (xy 0 0) (xy 1 0) (xy 1 1)) (pts (xy 2 2) (xy 3 2) (xy 3 3)))
      (bitmap (pos 0 0) (scale 1) (data "00")))`);
    expect(sheet.textSize).toEqual([2, 1.8]);
    expect(sheet.margins).toEqual({ left: 5, right: 6, top: 7, bottom: 8 });
    expect(sheet.items[0]).toMatchObject({
      kind: "text",
      text: "${TITLE}",
      pages: "first",
      rotation: 90,
      maxSize: [30, 4],
      size: [3, 2.5],
      lineWidth: 0.3,
      bold: true,
      hJustify: "right",
      vJustify: "bottom",
      labelIncrement: 2,
    });
    expect(sheet.items[1]).toMatchObject({ kind: "line", pages: "subsequent", lineWidth: 0.5, end: { x: 3, y: 4, corner: "rtcorner" } });
    expect(sheet.items[2]).toMatchObject({ kind: "polygon", rotation: 45, pos: { corner: "lbcorner" } });
    expect((sheet.items[2] as Extract<WksItem, { kind: "polygon" }>).outlines).toHaveLength(2);
    expect(sheet.skipped).toEqual({ bitmap: 1 });
  });
});
