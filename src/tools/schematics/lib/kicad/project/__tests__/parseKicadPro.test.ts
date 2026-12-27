/** @jest-environment node */
import { parseKicadPro } from "@/tools/schematics/lib/kicad/project/parseKicadPro";

// Trimmed from the TRS-80 Model I G E1 project file.
const TRS80_PRO = JSON.stringify({
  meta: { filename: "TRS80_Model_I_G_E1.kicad_pro", version: 1 },
  net_settings: {
    classes: [
      {
        bus_width: 12,
        clearance: 0.2,
        line_style: 0,
        name: "Default",
        schematic_color: "rgba(0, 0, 0, 0.000)",
        wire_width: 6,
      },
    ],
  },
  pcbnew: { page_layout_descr_file: "" },
  schematic: {
    drawing: {
      dashed_lines_dash_length_ratio: 12.0,
      dashed_lines_gap_length_ratio: 3.0,
      default_line_thickness: 6.0,
      default_text_size: 50.0,
      intersheets_ref_own_page: false,
      intersheets_ref_prefix: "",
      intersheets_ref_short: false,
      intersheets_ref_show: false,
      intersheets_ref_suffix: "",
      junction_size_choice: 3,
      label_size_ratio: 0.375,
      overbar_offset_ratio: 1.23,
      pin_symbol_size: 25.0,
      text_offset_ratio: 0.15,
    },
    page_layout_descr_file: "",
    subpart_first_id: 65,
    subpart_id_separator: 0,
  },
  sheets: [
    ["701a2cc1-ff66-476a-8e0a-77db17580c7f", "Root"],
    ["1beece86-3b4a-4528-b6de-6e777f4265b9", "Clock"],
  ],
  text_variables: {},
});

describe("parseKicadPro", () => {
  it("converts drawing settings from mils to mm", () => {
    const project = parseKicadPro(TRS80_PRO, "TRS80_Model_I_G_E1");
    expect(project.name).toBe("TRS80_Model_I_G_E1");
    expect(project.drawing.defaultLineWidth).toBeCloseTo(0.1524, 6);
    expect(project.drawing.defaultTextSize).toBeCloseTo(1.27, 6);
    expect(project.drawing.pinSymbolSize).toBeCloseTo(0.635, 6);
    expect(project.drawing.junctionSizeChoice).toBe(3);
    expect(project.drawing.intersheetRefsShow).toBe(false);
  });

  it("reads sheets, unit-letter settings and treats empty drawing-sheet paths as unset", () => {
    const project = parseKicadPro(TRS80_PRO, "TRS80_Model_I_G_E1");
    expect(project.sheets).toEqual([
      ["701a2cc1-ff66-476a-8e0a-77db17580c7f", "Root"],
      ["1beece86-3b4a-4528-b6de-6e777f4265b9", "Clock"],
    ]);
    expect(project.subpartIdSeparator).toBe(0);
    expect(String.fromCharCode(project.subpartFirstId)).toBe("A");
    expect(project.schematicDrawingSheetFile).toBeUndefined();
    expect(project.pcbDrawingSheetFile).toBeUndefined();
  });

  it("reads net classes and ignores the transparent 'unset' colour", () => {
    const [netClass] = parseKicadPro(TRS80_PRO, "p").netClasses;
    expect(netClass).toEqual({ name: "Default", wireWidth: 0.1524, busWidth: 0.3048, lineStyle: 0 });
  });

  it("falls back to KiCad defaults for a minimal project file", () => {
    const project = parseKicadPro("{}", "empty");
    expect(project.drawing.labelSizeRatio).toBe(0.375);
    expect(project.drawing.textOffsetRatio).toBe(0.15);
    expect(project.drawing.intersheetRefsPrefix).toBe("[");
    expect(project.netClasses).toEqual([]);
    expect(project.textVariables).toEqual({});
  });
});

/*
 * Which nets a class is for. The classes were read and their patterns were
 * not, so no net was ever in any class but Default.
 */
describe("a project's net class patterns", () => {
  const pro = (netSettings: unknown) => parseKicadPro(JSON.stringify({ net_settings: netSettings }), "p");

  it("are read in the file's order", () => {
    const project = pro({
      classes: [{ name: "Default" }, { name: "Power" }],
      netclass_patterns: [
        { netclass: "Power", pattern: "+5V" },
        { netclass: "Default", pattern: "/CPU/CLK" },
        { netclass: "Power", pattern: "/CPU/*" },
      ],
    });

    expect(project.netClassPatterns).toEqual([
      { netClass: "Power", pattern: "+5V" },
      { netClass: "Default", pattern: "/CPU/CLK" },
      { netClass: "Power", pattern: "/CPU/*" },
    ]);
  });

  it("stop at the last that names a class other than Default: what follows changes no net's class", () => {
    const project = pro({ netclass_patterns: [{ netclass: "Power", pattern: "+5V" }, { netclass: "Default", pattern: "GND" }, { netclass: "Default", pattern: "/X" }] });

    expect(project.netClassPatterns).toEqual([{ netClass: "Power", pattern: "+5V" }]);
  });

  it("are absent where every pattern names Default, as the hosted boards' do, and where there are none", () => {
    expect(pro({ netclass_patterns: [{ netclass: "Default", pattern: "/Cassette Interface/CASSOUT" }, { netclass: "Default", pattern: "GND" }] })).not.toHaveProperty("netClassPatterns");
    expect(pro({ netclass_patterns: [] })).not.toHaveProperty("netClassPatterns");
    expect(pro({ netclass_patterns: null })).not.toHaveProperty("netClassPatterns");
    expect(parseKicadPro(TRS80_PRO, "p")).not.toHaveProperty("netClassPatterns");
  });

  it("take the nets an older project names outright first, each as its name alone", () => {
    // KiCad 6 lists a class's nets in the class; KiCad 7.0 keeps a table of net and class.
    const six = pro({ classes: [{ name: "Default" }, { name: "Power", nets: ["+5V", "IRQ*"] }, { name: "Default", nets: ["/LAST"] }] });
    expect(six.netClassPatterns).toEqual([
      { netClass: "Power", pattern: "+5V", exact: true },
      { netClass: "Power", pattern: "IRQ*", exact: true },
    ]);

    const seven = pro({ netclass_assignments: { "/CLK": "Fast", "/D0": ["Bus", "Other"] }, netclass_patterns: [{ netclass: "Power", pattern: "+*" }] });
    expect(seven.netClassPatterns).toEqual([
      { netClass: "Fast", pattern: "/CLK", exact: true },
      { netClass: "Bus", pattern: "/D0", exact: true },
      { netClass: "Power", pattern: "+*" },
    ]);
  });

  it("pass over what is no pattern", () => {
    expect(pro({ netclass_patterns: [7, null, { netclass: "Power" }, { pattern: "x" }, { netclass: "Power", pattern: "" }, { netclass: "Power", pattern: "ok" }] }).netClassPatterns).toEqual([{ netClass: "Power", pattern: "ok" }]);
  });
});

