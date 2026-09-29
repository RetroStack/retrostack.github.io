/** @jest-environment node */
import { parseSexpr, SexprError, SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

describe("parseSexpr", () => {
  it("parses nested lists with heads and items", () => {
    const root = parseSexpr('(kicad_sch (version 20231120) (generator "eeschema"))');
    expect(root.head).toBe("kicad_sch");
    expect(root.childNum("version")).toBe(20231120);
    expect(root.childStr("generator")).toBe("eeschema");
  });

  it("keeps quoted numerals as strings and converts unquoted numerals", () => {
    const pad = parseSexpr('(pad "1" thru_hole circle (at -2.54 1e-3 90) (net 5 "5"))');
    expect(pad.atom(0)).toBe("1");
    expect(pad.child("at")?.atoms()).toEqual([-2.54, 0.001, 90]);
    expect(pad.child("net")?.atoms()).toEqual([5, "5"]);
  });

  it("does not treat identifiers that merely contain digits as numbers", () => {
    const node = parseSexpr("(layerselection 0x00010fc_ffffffff)");
    expect(node.atom(0)).toBe("0x00010fc_ffffffff");
    const uuid = parseSexpr("(uuid 1d2c-44)");
    expect(uuid.atom(0)).toBe("1d2c-44");
  });

  it("decodes KiCad string escapes", () => {
    const node = parseSexpr('(text "a\\"b\\\\c\\nd\\x41\\101")');
    expect(node.str(0)).toBe('a"b\\c\ndAA');
  });

  it("keeps non-ASCII text and empty strings", () => {
    const node = parseSexpr('(property "Value" "10µF Ω" "")');
    expect(node.atoms()).toEqual(["Value", "10µF Ω", ""]);
  });

  it("reads bar-quoted blobs used by embedded files", () => {
    const node = parseSexpr("(data |KLUv/QBY (not a list)|)");
    expect(node.str(0)).toBe("KLUv/QBY (not a list)");
  });

  it("resolves all three KiCad boolean flag forms", () => {
    const bare = parseSexpr("(pin passive line (at 0 0 0) hide (length 2.54))");
    const empty = parseSexpr("(effects (font (size 1 1)) (hide))");
    const yes = parseSexpr("(effects (hide yes))");
    const no = parseSexpr("(effects (hide no))");
    const absent = parseSexpr("(effects (font (size 1 1)))");
    expect(bare.flag("hide")).toBe(true);
    expect(empty.flag("hide")).toBe(true);
    expect(yes.flag("hide")).toBe(true);
    expect(no.flag("hide")).toBe(false);
    expect(absent.flag("hide")).toBeUndefined();
  });

  it("returns children filtered by name in file order", () => {
    const node = parseSexpr("(pts (xy 1 2) (xy 3 4) (arc (start 0 0)) (xy 5 6))");
    expect(node.children("xy").map((xy) => xy.atoms())).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    expect(node.children()).toHaveLength(4);
    expect(node.children()[2]).toBeInstanceOf(SNode);
  });

  it("handles CRLF line endings and tabs", () => {
    const root = parseSexpr("(a\r\n\t(b 1)\r\n\t(c \"x\"))\r\n");
    expect(root.childNum("b")).toBe(1);
    expect(root.childStr("c")).toBe("x");
  });

  it("reports unbalanced input with an offset", () => {
    expect(() => parseSexpr("(a (b 1)")).toThrow(SexprError);
    expect(() => parseSexpr("(a))")).toThrow(/Unbalanced '\)'/);
    expect(() => parseSexpr('(a "open)')).toThrow(/Unterminated string/);
    try {
      parseSexpr("(a) (b)");
    } catch (error) {
      expect(error).toBeInstanceOf(SexprError);
      expect((error as SexprError).offset).toBe(4);
    }
  });

  it("parses a real KiCad 8 placed-symbol snippet", () => {
    const text = `(symbol
		(lib_id "74xx:74LS04")
		(at 139.7 76.2 0)
		(unit 3)
		(exclude_from_sim no)
		(in_bom yes)
		(uuid "0b1c7c6f-1111-4222-8333-944445555666")
		(property "Reference" "Z42"
			(at 139.7 68.58 0)
			(effects (font (size 1.27 1.27)))
		)
		(pin "5" (uuid "a"))
		(instances
			(project "TRS80_Model_I_G_E1"
				(path "/701a2cc1-ff66-476a-8e0a-77db17580c7f/1beece86" (reference "Z42") (unit 3))
			)
		)
	)`;
    const symbol = parseSexpr(text);
    expect(symbol.childStr("lib_id")).toBe("74xx:74LS04");
    expect(symbol.child("at")?.atoms()).toEqual([139.7, 76.2, 0]);
    expect(symbol.flag("in_bom")).toBe(true);
    expect(symbol.flag("exclude_from_sim")).toBe(false);
    const path = symbol.child("instances")?.child("project")?.child("path");
    expect(path?.str(0)).toBe("/701a2cc1-ff66-476a-8e0a-77db17580c7f/1beece86");
    expect(path?.childStr("reference")).toBe("Z42");
    expect(path?.childNum("unit")).toBe(3);
  });
});
