/** @jest-environment node */
/**
 * A schematic's embedded pictures on the sheet.
 *
 * A picture's size is its pixels over its resolution, times its scale, and
 * it is centred on its place, as KiCad draws it.
 */
import { parseSchematic } from "@/tools/schematics/lib/kicad/schematic/parseSchematic";
import { paintSchematicPage } from "@/tools/schematics/lib/render/schematic/paintSchematicPage";
import { schematicStyle } from "@/tools/schematics/lib/render/schematic/schematicStyle";
import { pngBase64 } from "@/tools/schematics/testing/pngFixture";

const page = (items: string) =>
  paintSchematicPage(parseSchematic(`(kicad_sch (version 20231120) (generator "eeschema") (paper "A4") ${items})`, "t.kicad_sch"), { style: schematicStyle(), sheetPath: "/" });

describe("paintSchematicPage", () => {
  it("lists a picture at its place: 300 pixels at 300 to the inch are 25.4 mm, twice that at scale 2, about its centre", () => {
    const data = pngBase64({ width: 300, height: 150 });
    const { list } = page(`(image (at 100 50) (scale 2) (data "${data}"))`);

    expect(list.images).toEqual([{ data, bounds: { minX: 100 - 25.4, minY: 50 - 12.7, maxX: 100 + 25.4, maxY: 50 + 12.7 } }]);
  });

  it("sizes a picture by the file's own resolution where it has one", () => {
    // 96 pixels at 96 to the inch: one inch.
    const { list } = page(`(image (at 0 0) (data "${pngBase64({ width: 96, height: 96, pixelsPerMetre: 3780 })}"))`);

    const { bounds } = list.images![0]!;
    expect([bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].map((v) => Math.round(v * 1000) / 1000)).toEqual([-12.7, -12.7, 12.7, 12.7]);
  });

  it("has no pictures for a sheet with none, and the sheet's extent takes a picture in", () => {
    expect(page("").list.images).toBeUndefined();

    const far = page(`(image (at 1000 800) (data "${pngBase64({ width: 300, height: 300 })}"))`).list;
    expect(far.bounds!.maxX).toBeCloseTo(1012.7, 6);
    expect(far.bounds!.maxY).toBeCloseTo(812.7, 6);
  });
});
