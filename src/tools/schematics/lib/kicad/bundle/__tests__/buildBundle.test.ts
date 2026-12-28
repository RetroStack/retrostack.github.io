/** @jest-environment node */
import { createHash } from "node:crypto";
import { checkBundleFile, netlistFromFile, type ProjectIndexEntry } from "@/tools/schematics/lib/kicad/bundle/bundleFormat";
import { buildBundle, upsertProjectIndex, type BundleInput } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { readMini as read, readMiniGolden } from "@/tools/schematics/testing/miniProject";

const golden = readMiniGolden();
const input: BundleInput = {
  id: "mini",
  name: "mini",
  source: { kind: "directory", name: "mini" },
  read,
  defaultDrawingSheet: DEFAULT_DRAWING_SHEET,
};
const parsed = (files: Map<string, string>, name: string): unknown => JSON.parse(files.get(name)!);

describe("buildBundle", () => {
  it("writes the bundle files, byte for byte the same on every run", async () => {
    const [first, second] = [await buildBundle(input), await buildBundle(input)];
    expect([...first.files.keys()]).toEqual(["project.json", "lib-symbols.json", "sheets/mini.json", "sheets/sub.json", "netlist.json", "import-report.json"]);
    expect(second.files).toEqual(first.files);
  });

  it("records every input file with its hash and format version", async () => {
    const project = checkBundleFile(parsed((await buildBundle(input)).files, "project.json"), "project");
    const sha = (file: string) => createHash("sha256").update(read(file)!).digest("hex");
    expect(project.files.map((f) => [f.path, f.kind, f.sha256])).toEqual([
      ["mini.kicad_pro", "project", sha("mini.kicad_pro")],
      ["mini.kicad_sch", "schematic", sha("mini.kicad_sch")],
      ["sub.kicad_sch", "schematic", sha("sub.kicad_sch")],
    ]);
    expect(project.files[1]).toMatchObject({ version: 20231120, generator: "eeschema" });
  });

  it("carries each sheet instance and KiCad's nets", async () => {
    const { files, entry } = await buildBundle(input);
    const project = checkBundleFile(parsed(files, "project.json"), "project");
    expect(project.instances.map((i) => i.humanPath)).toEqual(["/", "/ChanA/", "/ChanB/"]);
    expect(project.sheets).toEqual([
      { file: "mini.kicad_sch", slug: "mini" },
      { file: "sub.kicad_sch", slug: "sub" },
    ]);
    const nets = netlistFromFile(checkBundleFile(parsed(files, "netlist.json"), "netlist")).nets.filter((n) => n.nodes.length > 0);
    expect(nets.map((n) => n.name)).toEqual(golden.nets.map((n) => n.name));
    expect(entry.stats).toMatchObject({ sheets: 3, schematicFiles: 2, nets: 21, buses: 1 });
  });

  /*
   * Knockout text is drawn as a box with the letters in the board's colour,
   * where KiCad cuts them out. The import says so, since it shows on a board
   * with something under the text.
   */
  describe("a board with knockout text", () => {
    const board = (texts: string) => `(kicad_pcb (version 20240108) (generator "pcbnew")
  (layers (0 "F.Cu" signal) (37 "F.SilkS" user))
  (net 0 "")
  (footprint "Lib:X" (layer "F.Cu") (uuid "fp1") (at 10 10)
    (fp_text user "IN" (at 0 0) (layer "F.SilkS" knockout) (uuid "t0") (effects (font (size 1 1) (thickness 0.15)))))
  ${texts})`;
    const grText = (flag: string) => `(gr_text "A" (at 1 1) (layer "F.SilkS"${flag}) (effects (font (size 1 1) (thickness 0.15))))`;
    const warningsFor = async (text: string) => (await buildBundle({ ...input, read: (file: string) => (file === "mini.kicad_pcb" ? text : read(file)) })).report.warnings.filter((warning) => warning.includes("knockout"));

    it("is told how many there are, on the board and in its footprints", async () => {
      expect(await warningsFor(board(grText(" knockout") + grText(" knockout")))).toEqual([
        "3 knockout texts on the board are drawn as a filled box with the letters in the board's colour; KiCad cuts the letters out of the box.",
      ]);
    });

    it("is told of one as of one", async () => {
      expect(await warningsFor(board(""))).toEqual(["1 knockout text on the board is drawn as a filled box with the letters in the board's colour; KiCad cuts the letters out of the box."]);
    });

    it("is told nothing where the board has none", async () => {
      expect(await warningsFor(board(grText("")).replace(" knockout", ""))).toEqual([]);
    });
  });

  /*
   * "Unbalanced '('" was the whole of it: in a project of forty sheets, not
   * which file, and not where in it.
   */
  describe("a file that does not parse", () => {
    /** The file cut off after its first `lines` lines, which leaves a list open. */
    const cutAfter = (text: string, lines: number) => text.split("\n").slice(0, lines).join("\n");

    it("is said by its path and the line the open list starts on: a sheet", async () => {
      // Its fifth line opens (lib_symbols, which the cut leaves open.
      const broken = { ...input, read: (file: string) => (file === "sub.kicad_sch" ? cutAfter(read(file)!, 5) : read(file)) };

      await expect(buildBundle(broken)).rejects.toThrow(/^sub\.kicad_sch, line 5: Unbalanced '\('$/);
    });

    it("is said by its path and line: the board", async () => {
      const board = '(kicad_pcb (version 20240108)\n  (net 0 "")\n  (net 1 "GND"\n';
      const broken = { ...input, read: (file: string) => (file === "mini.kicad_pcb" ? board : read(file)) };

      await expect(buildBundle(broken)).rejects.toThrow(/^mini\.kicad_pcb, line 3: Unbalanced '\('$/);
    });

    it("is said by its path and line: one bracket too many in the middle of a sheet", async () => {
      // The first of the two closes the file's own list on its third line; the second closes nothing.
      const lines = read("mini.kicad_sch")!.split("\n");
      lines[2] = `${lines[2]}))`;
      const broken = { ...input, read: (file: string) => (file === "mini.kicad_sch" ? lines.join("\n") : read(file)) };

      await expect(buildBundle(broken)).rejects.toThrow(/^mini\.kicad_sch, line 3: Unbalanced '\)'$/);
    });

    it("names the board in the refusal of a file that is not one", async () => {
      const broken = { ...input, read: (file: string) => (file === "mini.kicad_pcb" ? "(kicad_sch (version 1))" : read(file)) };

      await expect(buildBundle(broken)).rejects.toThrow("mini.kicad_pcb: not a KiCad board (found 'kicad_sch')");
    });
  });

  it("reports missing sheet files and the missing board instead of failing", async () => {
    const { report, files } = await buildBundle({ ...input, read: (file) => (file === "sub.kicad_sch" ? undefined : read(file)) });
    expect(report.hierarchy.map((issue) => issue.code)).toEqual(["missing-file", "missing-file"]);
    expect(report.warnings).toEqual(["mini.kicad_pcb not found; the project has no board view"]);
    expect(files.has("board.json")).toBe(false);
  });
});

describe("a label that names its sheet", () => {
  // The page is drawn with a sheet's own variables expanded (its name, path,
  // page and title block), and the netlist expanded the project's only. A
  // global label "${SHEETNAME}_CLK" on a sheet placed twice was drawn as
  // ChanA_CLK and ChanB_CLK, and netlisted as one net named as it is written.
  const names = async (label: string, extra: Record<string, string> = {}) => {
    const sub = read("sub.kicad_sch")!.replace('(global_label "CLK"', `(global_label "${label}"`);
    const texts: Record<string, string> = { "sub.kicad_sch": sub, ...extra };
    const { files } = await buildBundle({ ...input, read: (file) => texts[file] ?? read(file) });
    return netlistFromFile(checkBundleFile(parsed(files, "netlist.json"), "netlist")).nets.map((net) => net.name);
  };

  it("is one net on each instance of the sheet, named as it is drawn", async () => {
    const nets = await names("${SHEETNAME}_CLK");

    expect(nets).toContain("ChanA_CLK");
    expect(nets).toContain("ChanB_CLK");
    expect(nets.filter((name) => name.includes("${"))).toEqual([]);
  });

  it("can take the project's name", async () => {
    const nets = await names("${PROJECTNAME}_CLK");

    expect(nets).toContain("mini_CLK");
    expect(nets.filter((name) => name.includes("${"))).toEqual([]);
  });

  it("can take the sheet's path and page as well", async () => {
    const nets = await names("P${#}_OF_${##}${SHEETPATH}");

    // Pages 2 and 3 of 3; "/" in a label's text is kept escaped in a net's name, as KiCad keeps it.
    expect(nets.filter((name) => name.startsWith("P2_OF_3") || name.startsWith("P3_OF_3"))).toHaveLength(2);
    expect(nets.some((name) => name.startsWith("P2_OF_3") && name.includes("ChanA"))).toBe(true);
    expect(nets.some((name) => name.startsWith("P3_OF_3") && name.includes("ChanB"))).toBe(true);
  });

  it("can take the sheet's title block, and still the project's own variables", async () => {
    const pro = JSON.stringify({ ...(JSON.parse(read("mini.kicad_pro")!) as object), text_variables: { BOARD: "MAIN" } });

    const nets = await names("${BOARD}_REV${REVISION}", { "mini.kicad_pro": pro });

    // sub.kicad_sch's title block says (rev "1"); both instances share the one global net.
    expect(nets).toContain("MAIN_REV1");
  });

  it("stays as written where it names what only a drawing has: the date and KiCad's version would change the bundle from run to run", async () => {
    const nets = await names("${CURRENT_DATE}_${KICAD_VERSION}");

    expect(nets).toContain("${CURRENT_DATE}_${KICAD_VERSION}");
  });
});

describe("files that begin with a byte-order mark", () => {
  // Some editors put U+FEFF at the start of a file they save as UTF-8, and
  // the files are read with it in place so that their hashes match the
  // site importer's. The mark was then an atom outside any list to the
  // S-expression parser and a syntax error to JSON.parse: a project touched
  // by such an editor would not import.
  const BOM = "\uFEFF";
  const marked: BundleInput = { ...input, read: (file) => (/\.kicad_(sch|pro)$/.test(file) && read(file) !== undefined ? BOM + read(file)! : read(file)) };

  it("import as the same project", async () => {
    const [plain, withMark] = [await buildBundle(input), await buildBundle(marked)];

    expect(withMark.entry.stats).toEqual(plain.entry.stats);
    expect(withMark.files.get("netlist.json")).toEqual(plain.files.get("netlist.json"));
    expect(withMark.files.get("sheets/mini.json")).toEqual(plain.files.get("sheets/mini.json"));
  });

  it("are hashed as they are on disk, mark included", async () => {
    const project = checkBundleFile(parsed((await buildBundle(marked)).files, "project.json"), "project");
    const sha = (text: string) => createHash("sha256").update(text).digest("hex");

    expect(project.files.find((file) => file.path === "mini.kicad_sch")!.sha256).toBe(sha(BOM + read("mini.kicad_sch")!));
    expect(project.files.find((file) => file.path === "mini.kicad_pro")!.sha256).toBe(sha(BOM + read("mini.kicad_pro")!));
  });
});

describe("sheets kept in folders", () => {
  // KiCad writes a sheet's file relative to the file that places it. Every
  // sheet file was looked up from the top of the project instead, so a sheet
  // in a folder could not find the sheets beside it and its whole subtree
  // went missing.
  const SHEET = (name: string, file: string, uuid: string) =>
    `  (sheet (at 150 50) (size 20 10) (fields_autoplaced yes) (stroke (width 0.1524) (type solid)) (fill (color 0 0 0 0.0000)) (uuid "${uuid}")\n` +
    `    (property "Sheetname" "${name}" (at 150 49 0) (effects (font (size 1.27 1.27)) (justify left bottom)))\n` +
    `    (property "Sheetfile" "${file}" (at 150 61 0) (effects (font (size 1.27 1.27)) (justify left top))))\n`;
  const EMPTY_SHEET = (uuid: string) => `(kicad_sch (version 20231120) (generator "eeschema") (generator_version "8.0")\n  (uuid "${uuid}")\n  (paper "A4")\n  (lib_symbols)\n)\n`;
  /** A sheet's text with more sheet symbols placed on it. */
  const withSheets = (text: string, sheets: string) => text.replace(/\)\s*$/, `${sheets})\n`);

  /**
   * mini, rearranged: its two channels are blocks/chan.kicad_sch, which places
   * leaf.kicad_sch (beside it) and ../shared/io.kicad_sch (up and across).
   */
  function nested(extra: Record<string, string> = {}): BundleInput {
    const root = read("mini.kicad_sch")!
      .replace('"Sheetfile" "sub.kicad_sch"', '"Sheetfile" "blocks/chan.kicad_sch"')
      .replace('"Sheetfile" "sub.kicad_sch"', '"Sheetfile" "./blocks/../blocks/chan.kicad_sch"');
    const texts: Record<string, string> = {
      "mini.kicad_pro": read("mini.kicad_pro")!,
      "mini.kicad_sch": root,
      "blocks/chan.kicad_sch": withSheets(
        read("sub.kicad_sch")!,
        SHEET("Leaf", "leaf.kicad_sch", "30000000-0000-4000-8000-000000000001") + SHEET("IO", "../shared/io.kicad_sch", "30000000-0000-4000-8000-000000000002"),
      ),
      "blocks/leaf.kicad_sch": EMPTY_SHEET("20000000-0000-4000-8000-000000000001"),
      "shared/io.kicad_sch": EMPTY_SHEET("20000000-0000-4000-8000-000000000002"),
      ...extra,
    };
    // Exact paths only, as a folder on disk answers: nothing here tidies a path for the builder.
    return { ...input, read: (file) => texts[file] };
  }

  it("are found from the sheet that places them, at any depth", async () => {
    const { files, report, entry } = await buildBundle(nested());
    const project = checkBundleFile(parsed(files, "project.json"), "project");

    expect(report.hierarchy).toEqual([]);
    expect(project.files.filter((file) => file.kind === "schematic").map((file) => file.path)).toEqual([
      "mini.kicad_sch",
      "blocks/chan.kicad_sch",
      "blocks/leaf.kicad_sch",
      "shared/io.kicad_sch",
    ]);
    expect(new Set(project.instances.map((instance) => instance.humanPath))).toEqual(new Set(["/", "/ChanA/", "/ChanA/Leaf/", "/ChanA/IO/", "/ChanB/", "/ChanB/Leaf/", "/ChanB/IO/"]));
    expect(entry.stats).toMatchObject({ sheets: 7, schematicFiles: 4 });
  });

  it("are one file however their path is written", async () => {
    // "blocks/chan.kicad_sch" and "./blocks/../blocks/chan.kicad_sch" are the same file: read once, drawn once.
    const { files } = await buildBundle(nested());
    const project = checkBundleFile(parsed(files, "project.json"), "project");

    expect(project.sheets.map((sheet) => sheet.file)).toEqual(["mini.kicad_sch", "blocks/chan.kicad_sch", "blocks/leaf.kicad_sch", "shared/io.kicad_sch"]);
    expect(new Set(project.sheets.map((sheet) => sheet.slug)).size).toBe(4);
  });

  it("are reported missing, and the rest still imported, when a path climbs out of the project or names nothing", async () => {
    const stray = withSheets(read("sub.kicad_sch")!, SHEET("Out", "../../outside.kicad_sch", "30000000-0000-4000-8000-000000000003") + SHEET("Blank", "", "30000000-0000-4000-8000-000000000004"));

    const { report, entry } = await buildBundle(nested({ "blocks/chan.kicad_sch": stray }));

    expect(report.hierarchy.map((issue) => issue.code)).toEqual(["missing-file", "missing-file", "missing-file", "missing-file"]);
    expect(report.hierarchy[0]!.message).toContain("outside.kicad_sch");
    expect(entry.stats).toMatchObject({ sheets: 3, schematicFiles: 2 });
  });
});

describe("upsertProjectIndex", () => {
  it("replaces a project by id and keeps the list sorted", () => {
    const entry = (id: string, name = id): ProjectIndexEntry => ({ id, name, source: { kind: "directory", name: id }, stats: {} });
    const index = upsertProjectIndex(upsertProjectIndex(undefined, entry("zeta")), entry("alpha"));
    expect(upsertProjectIndex(index, entry("zeta", "Zeta 2")).projects.map((p) => [p.id, p.name])).toEqual([
      ["alpha", "alpha"],
      ["zeta", "Zeta 2"],
    ]);
  });
});

/*
 * A net class pattern is read with * and ? and as nothing more. KiCad reads
 * it as a regular expression too, so one written as an expression matches
 * nothing here: the report says so, where a class would otherwise be missing
 * from the drawing without a word.
 */
describe("a net class pattern that is a regular expression", () => {
  const withPatterns = (patterns: { netclass: string; pattern: string }[]): BundleInput => {
    const pro = JSON.parse(read("mini.kicad_pro")!) as { net_settings: { classes: unknown[] } };
    const text = JSON.stringify({ ...pro, net_settings: { ...pro.net_settings, classes: [...pro.net_settings.classes, { name: "Fast" }], netclass_patterns: patterns } });
    return { ...input, read: (file) => (file === "mini.kicad_pro" ? text : read(file)) };
  };

  it("is named in the import's notes when it matched no net", async () => {
    const { report } = await buildBundle(withPatterns([{ netclass: "Fast", pattern: "/D[0-9]+" }, { netclass: "Fast", pattern: "CL?" }, { netclass: "Fast", pattern: "Net-(U1B-A)" }]));

    expect(report.warnings).toContain('Net class pattern "/D[0-9]+" matched no net: patterns are read with * and ?, not as regular expressions.');
    expect(report.warnings.filter((warning) => warning.startsWith("Net class pattern"))).toHaveLength(1);
  });

  it("is not mentioned by a project whose patterns all match, or that has none", async () => {
    expect((await buildBundle(withPatterns([{ netclass: "Fast", pattern: "/D?" }]))).report.warnings.some((warning) => warning.startsWith("Net class pattern"))).toBe(false);
    expect((await buildBundle(input)).report.warnings.some((warning) => warning.startsWith("Net class pattern"))).toBe(false);
  });
});

