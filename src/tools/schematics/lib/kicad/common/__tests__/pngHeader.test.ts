/** @jest-environment node */
/**
 * How large an embedded picture is, from its PNG header.
 *
 * A schematic carries a picture as base64 PNG with a place and a scale. Its
 * size on the sheet is its pixels over its resolution: the file's own, from
 * its pHYs chunk, or 300 pixels per inch where it has none, as KiCad draws it.
 */
import { pngHeader } from "@/tools/schematics/lib/kicad/common/pngHeader";
import { pngBase64, pngBytes } from "@/tools/schematics/testing/pngFixture";

describe("pngHeader", () => {
  it("reads the width and height in pixels, and 300 pixels per inch where the file says nothing", () => {
    expect(pngHeader(pngBase64({ width: 600, height: 300 }))).toEqual({ width: 600, height: 300, ppi: 300 });
  });

  it("reads the file's own resolution from its pHYs chunk, in pixels per metre", () => {
    // 3780 pixels per metre is 96 per inch; 11811 is 300.
    expect(pngHeader(pngBase64({ width: 96, height: 48, pixelsPerMetre: 3780 }))).toEqual({ width: 96, height: 48, ppi: 96 });
    expect(pngHeader(pngBase64({ width: 96, height: 48, pixelsPerMetre: 11811 }))?.ppi).toBe(300);
  });

  it("finds pHYs behind other chunks, however long they are", () => {
    const behind = pngBase64({ width: 10, height: 10, pixelsPerMetre: 2835, before: [["gAMA", 4], ["iCCP", 3000], ["tEXt", 41]] });

    expect(pngHeader(behind)).toEqual({ width: 10, height: 10, ppi: 72 });
  });

  it("keeps 300 where pHYs gives no unit, which is an aspect ratio and no resolution, or no size at all", () => {
    expect(pngHeader(pngBase64({ width: 10, height: 10, pixelsPerMetre: 2, unit: 0 }))?.ppi).toBe(300);
    expect(pngHeader(pngBase64({ width: 10, height: 10, pixelsPerMetre: 0 }))?.ppi).toBe(300);
  });

  it("reads through the line breaks a file wraps the data with", () => {
    const wrapped = pngBase64({ width: 640, height: 480 }).replace(/(.{20})/g, "$1\n");

    expect(pngHeader(wrapped)).toEqual({ width: 640, height: 480, ppi: 300 });
  });

  it("is undefined for what is no PNG, is cut short, or has no size", () => {
    expect(pngHeader("")).toBeUndefined();
    expect(pngHeader("not base64 at all !!")).toBeUndefined();
    expect(pngHeader(Buffer.from("GIF89a, and then some more bytes to be long enough").toString("base64"))).toBeUndefined();
    expect(pngHeader(Buffer.from(pngBytes({ width: 5, height: 5 }).slice(0, 20)).toString("base64"))).toBeUndefined();
    expect(pngHeader(pngBase64({ width: 0, height: 5 }))).toBeUndefined();
  });

  it("stops at the picture: a file with no end to its chunks is not read on and on", () => {
    // A chunk that claims four thousand million bytes: the walk ends there, with what it has.
    const bytes = [...pngBytes({ width: 8, height: 8 }).slice(0, 33), 0xff, 0xff, 0xff, 0xff, ...[..."zzZz"].map((letter) => letter.charCodeAt(0))];

    expect(pngHeader(Buffer.from(bytes).toString("base64"))).toEqual({ width: 8, height: 8, ppi: 300 });
  });
});
