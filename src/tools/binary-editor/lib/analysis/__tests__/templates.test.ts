/*
 * The built-in ROM templates: five layouts that nothing read. A template with
 * magic bytes is known by them. One without is only a guess by the file's
 * size and name, so it is offered and never applied unasked: two of the five
 * are 8 KB `.bin` files.
 */
import { fittingTemplates, identifiedRegions, templateRegions, ROM_TEMPLATES } from "../templates";

/** An iNES file: the four magic bytes, the rest of the header, and some PRG. */
const ines = () => {
  const data = new Uint8Array(16 + 64);
  data.set([0x4e, 0x45, 0x53, 0x1a, 2, 1]);
  return data;
};
const named = (regions: { name: string; start: number; end: number; type: string }[]) => regions.map(({ name, start, end, type }) => ({ name, start, end, type }));

describe("the built-in ROM templates", () => {
  it("are the five the data file holds, each with numbers for its offsets and sizes", () => {
    expect(ROM_TEMPLATES.map((template) => template.id)).toEqual(["nes-ines-rom", "commodore-64-kernal", "commodore-64-basic", "commodore-64-chargen", "apple-ii-rom"]);
    for (const template of ROM_TEMPLATES) {
      for (const region of template.regions) {
        expect([typeof region.offset, typeof region.size]).toEqual(["number", "number"]);
        // The file is data: a region type the editor does not have would be drawn as nothing.
        expect(["header", "character-rom", "program", "data", "checksum", "padding", "unknown", "custom"]).toContain(region.type);
      }
    }
  });
});

describe("fittingTemplates", () => {
  it("knows an iNES file by its header, whatever the file is called", () => {
    expect(fittingTemplates(ines(), "game.nes")).toEqual([{ template: expect.objectContaining({ id: "nes-ines-rom" }), identified: true }]);
    expect(fittingTemplates(ines(), "dump.bin").map((fit) => fit.template.id)).toEqual(["nes-ines-rom"]);
  });

  it("does not take a file for iNES by its name alone", () => {
    expect(fittingTemplates(new Uint8Array(80), "game.nes")).toEqual([]);
  });

  it("offers both 8 KB Commodore ROMs for an 8 KB .bin, as guesses", () => {
    const fits = fittingTemplates(new Uint8Array(8192), "kernal.bin");

    expect(fits.map((fit) => [fit.template.id, fit.identified])).toEqual([
      ["commodore-64-kernal", false],
      ["commodore-64-basic", false],
    ]);
  });

  it("goes by the size the template's regions come to, and by the extensions it names", () => {
    expect(fittingTemplates(new Uint8Array(4096), "chargen.ROM").map((fit) => fit.template.id)).toEqual(["commodore-64-chargen"]);
    expect(fittingTemplates(new Uint8Array(12288), "apple.rom").map((fit) => fit.template.id)).toEqual(["apple-ii-rom"]);
    expect(fittingTemplates(new Uint8Array(4097), "chargen.rom")).toEqual([]);
    expect(fittingTemplates(new Uint8Array(4096), "chargen.chr")).toEqual([]);
  });
});

describe("templateRegions", () => {
  it("turns an iNES header into its one region", () => {
    const [fit] = fittingTemplates(ines(), "game.nes");

    const regions = templateRegions(fit!.template, ines().length);

    expect(named(regions)).toEqual([{ name: "Header", start: 0, end: 15, type: "header" }]);
    expect(regions[0]).toMatchObject({ color: "#ff2a6d", description: expect.stringContaining("iNES header") });
    expect(regions[0]!.id).toEqual(expect.any(String));
  });

  it("gives the same regions each time, so that applying a template twice changes nothing", () => {
    const [fit] = fittingTemplates(ines(), "game.nes");

    expect(templateRegions(fit!.template, 80)).toEqual(templateRegions(fit!.template, 80));
  });

  it("lays the Kernal out end to end", () => {
    const kernal = ROM_TEMPLATES.find((template) => template.id === "commodore-64-kernal")!;

    expect(named(templateRegions(kernal, 8192))).toEqual([
      { name: "Editor", start: 0, end: 4095, type: "program" },
      { name: "Kernal", start: 4096, end: 7935, type: "program" },
      { name: "Vectors", start: 7936, end: 8191, type: "data" },
    ]);
  });

  it("stops a region at the end of the data, and leaves out one that starts past it", () => {
    const kernal = ROM_TEMPLATES.find((template) => template.id === "commodore-64-kernal")!;

    expect(named(templateRegions(kernal, 5000))).toEqual([
      { name: "Editor", start: 0, end: 4095, type: "program" },
      { name: "Kernal", start: 4096, end: 4999, type: "program" },
    ]);
  });
});

describe("identifiedRegions", () => {
  it("gives the regions of the one template the bytes identify", () => {
    expect(named(identifiedRegions(ines()))).toEqual([{ name: "Header", start: 0, end: 15, type: "header" }]);
  });

  it("gives none for a file known only by its size", () => {
    expect(identifiedRegions(new Uint8Array(8192))).toEqual([]);
  });
});
