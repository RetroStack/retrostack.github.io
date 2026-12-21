/** @jest-environment node */
import { expandTextVariables } from "@/tools/schematics/lib/kicad/common/kicadText";
import { sheetTextResolver, type SheetTextVariables } from "@/tools/schematics/lib/kicad/common/sheetTextVariables";

const SHEET: SheetTextVariables = {
  titleBlock: { title: "Video", date: "1978-05-01", rev: "G", company: "Tandy", comments: { 1: "Drawn from the board", 9: "Last" } },
  pageNumber: "4",
  sheetCount: 21,
  sheetName: "Video Latch",
  sheetPath: "/Video/Video Latch/",
  project: { BOARD: "MAIN", TITLE: "the project's, which the sheet's own hides" },
};
const expand = (text: string, vars: SheetTextVariables = SHEET) => expandTextVariables(text, sheetTextResolver(vars));

describe("sheetTextResolver", () => {
  it("knows a sheet's name, path, page and how many sheets there are", () => {
    expect(expand("${SHEETNAME} | ${SHEETPATH} | ${#} of ${##}")).toBe("Video Latch | /Video/Video Latch/ | 4 of 21");
  });

  it("knows the sheet's title block, with a comment that is not there as nothing", () => {
    expect(expand("${TITLE} ${REVISION} ${ISSUE_DATE} ${COMPANY}")).toBe("Video G 1978-05-01 Tandy");
    expect(expand("[${COMMENT1}][${COMMENT2}][${COMMENT9}]")).toBe("[Drawn from the board][][Last]");
    expect(expand("[${TITLE}]", { ...SHEET, titleBlock: { comments: {} } })).toBe("[]");
  });

  it("falls back to the project's variables, which do not hide the sheet's own", () => {
    expect(expand("${BOARD}_${TITLE}")).toBe("MAIN_Video");
  });

  it("leaves alone what it does not know: the date and KiCad's version are a drawing's", () => {
    expect(expand("${CURRENT_DATE} ${KICAD_VERSION} ${FILENAME} ${NOPE}")).toBe("${CURRENT_DATE} ${KICAD_VERSION} ${FILENAME} ${NOPE}");
    expect(expand("${BOARD}", { ...SHEET, project: undefined })).toBe("${BOARD}");
  });
});
