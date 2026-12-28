/** @jest-environment node */
import { hitTolerance } from "@/tools/schematics/lib/render/core/hitIndex";
import { boardScene, netBounds, paintBoardPicture, schematicScene } from "@/tools/schematics/lib/viewer/scenes";
import { loadMini as load, readMini } from "@/tools/schematics/testing/miniProject";

const BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (generator_version "8.0") (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (44 "Edge.Cuts" user))
  (net 0 "")
  (gr_rect (start 20 30) (end 120 90) (stroke (width 0.1) (type solid)) (fill none) (layer "Edge.Cuts") (uuid "e1")))`;

describe("schematicScene", () => {
  it("fits the page and gives each wire the net of its own sheet instance", async () => {
    const loaded = await load();
    const [chanA, chanB] = loaded.project.instances.filter((i) => i.file === "sub.kicad_sch");
    const wireNets = (instance: typeof chanA) => {
      const scene = schematicScene(loaded, instance!);
      // KiCad's A4 is 11693 × 8268 mils.
      expect(scene.fit).toEqual({ minX: 0, minY: 0, maxX: 297.0022, maxY: 210.0072 });
      return new Set(scene.list.layers.get("wire")!.map((batch) => batch.net));
    };
    const expected = (instance: typeof chanA) => new Set([...loaded.netlist.items.get(instance!.path)!].filter(([key]) => key.startsWith("w:")).map(([, item]) => item.net));
    expect(wireNets(chanA)).toEqual(expected(chanA));
    expect(wireNets(chanB)).toEqual(expected(chanB));
    // Both channels reach shared nets through their sheet pins, but not only those.
    expect(wireNets(chanA)).not.toEqual(wireNets(chanB));
  });

  it("keeps wires pickable within half the 50 mil grid diagonal, however far the view is zoomed in", async () => {
    const loaded = await load();
    const chanA = loaded.project.instances.find((i) => i.humanPath === "/ChanA/")!;
    const scene = schematicScene(loaded, chanA);
    const key = "w:00000000-0000-4000-8000-000000000002";
    // The wire runs from (50.8, 50.8) to (60.96, 50.8); 1000 px/mm makes 5 px only 5 µm.
    const tolerance = hitTolerance(1000, scene.hitFloor);
    expect(scene.hits.pick([55, 51.6], tolerance)?.data).toEqual({ kind: "wire", key, net: loaded.netlist.items.get(chanA.path)!.get(key)!.net });
    expect(scene.hits.pick([55, 51.8], tolerance)?.data.key).not.toBe(key);
  });

  it("keys scenes by sheet instance, so switching sheets fits the new page", async () => {
    const loaded = await load();
    const keys = loaded.project.instances.map((instance) => schematicScene(loaded, instance).key);
    expect(new Set(keys).size).toBe(loaded.project.instances.length);
  });
});

describe("paintBoardPicture", () => {
  it("fits the board outline and draws no page frame", async () => {
    const picture = paintBoardPicture(await load({ "mini.kicad_pcb": BOARD }), "front")!;
    expect(picture.fit.minX).toBeCloseTo(20 - 0.05, 6);
    expect(picture.fit.maxY).toBeCloseTo(90 + 0.05, 6);
    expect([...picture.list.layers.keys()]).toEqual(["Edge.Cuts"]);
  });

  it("mirrors the view of the back and keeps the same view key, so flipping keeps the camera", async () => {
    const loaded = await load({ "mini.kicad_pcb": BOARD });
    const [front, back] = [paintBoardPicture(loaded, "front")!, paintBoardPicture(loaded, "back")!];
    expect([front.flipX, back.flipX]).toEqual([false, true]);
    expect(back.key).toBe(front.key);
  });

  it("is absent for a project without a board", async () => {
    expect(paintBoardPicture(await load(), "front")).toBeUndefined();
  });
});

describe("boardScene", () => {
  const TRACKS = BOARD.replace(
    "(net 0 \"\")",
    `(net 0 "") (net 1 "A")
  (segment (start 30 40) (end 60 40) (width 0.25) (layer "F.Cu") (net 1) (uuid "t1"))
  (via (at 60 40) (size 0.8) (drill 0.4) (layers "F.Cu" "B.Cu") (net 1) (uuid "v1"))`,
  );

  it("draws no painter layer of a hidden board layer, but keeps the holes", async () => {
    const loaded = await load({ "mini.kicad_pcb": TRACKS });
    const scene = boardScene(loaded, paintBoardPicture(loaded, "front")!, "front", new Set(["F.Cu"]));
    expect(scene.policy.layerOrder.filter((layer) => layer.includes("F.Cu"))).toEqual([]);
    expect(scene.policy.layerOrder).toContain("B.Cu");
    expect(scene.policy.layerOrder).toContain("via_holes");
  });

  it("bounds a net by what the view draws of it, hidden layers left out", async () => {
    const loaded = await load({ "mini.kicad_pcb": TRACKS });
    const picture = paintBoardPicture(loaded, "front")!;
    const shown = netBounds(boardScene(loaded, picture, "front", new Set()), new Set([1]))!;
    expect([shown.minX, shown.maxX]).toEqual([30 - 0.125, 60.4]);
    const onlyVia = netBounds(boardScene(loaded, picture, "front", new Set(["F.Cu"])), new Set([1]))!;
    expect(onlyVia.minX).toBeCloseTo(59.6, 6);
    expect(netBounds(boardScene(loaded, picture, "front", new Set()), new Set([7]))).toBeUndefined();
  });

  it("cannot pick tracks on hidden layers, but still picks vias", async () => {
    const loaded = await load({ "mini.kicad_pcb": TRACKS });
    const picture = paintBoardPicture(loaded, "front")!;
    const pick = (hidden: string[], x: number) => {
      const scene = boardScene(loaded, picture, "front", new Set(hidden));
      return scene.hits.pick([x, 40], 0.1, scene.pickable)?.data.kind;
    };
    expect(pick([], 40)).toBe("track");
    expect(pick(["F.Cu"], 40)).toBeUndefined();
    expect(pick(["F.Cu", "B.Cu"], 60)).toBe("via");
  });
});

/*
 * The mini project's CLK is a global label on the root sheet and on the
 * sub-sheet, which is used twice: three pages. Its settings say nothing of
 * intersheet references, which is KiCad's "off".
 */
describe("intersheet references in the viewer", () => {
  const pro = JSON.parse(readMini("mini.kicad_pro")!) as { schematic: { drawing: Record<string, unknown> } };
  const withRefs = (drawing: Record<string, unknown>) => ({
    "mini.kicad_pro": JSON.stringify({ ...pro, schematic: { ...pro.schematic, drawing: { ...pro.schematic.drawing, intersheets_ref_show: true, ...drawing } } }),
  });
  /** The sheet's file with `text` written beside CLK as a field of its own, where the reference goes. */
  const literally = (file: string, text: string) => {
    const hidden = /\(property "Intersheetrefs" "\$\{INTERSHEET_REFS\}" (\(at [^)]*\)) \(effects \(font \(size 1\.27 1\.27\)\) \(hide yes\)\)\)/;
    const source = readMini(file)!;
    expect(source).toMatch(hidden);
    return { [file]: source.replace(hidden, (property, at: string) => `${property} (property "Note" "${text}" ${at} (effects (font (size 1.27 1.27))))`) };
  };
  const fields = async (files: Record<string, string>, humanPath: string) => {
    const loaded = await load(files);
    const scene = schematicScene(loaded, loaded.project.instances.find((instance) => instance.humanPath === humanPath)!);
    return (scene.list.layers.get("fields") ?? []).flatMap((batch) => batch.shapes);
  };

  it("numbers the mini project's pages 1 to 3", async () => {
    const loaded = await load();
    expect(loaded.project.instances.map((instance) => [instance.humanPath, instance.page])).toEqual([["/", "1"], ["/ChanA/", "2"], ["/ChanB/", "3"]]);
  });

  it("writes the pages a global label is on beside it, where the project shows them", async () => {
    expect(await fields(withRefs({}), "/")).toEqual(await fields(literally("mini.kicad_sch", "[1,2,3]"), "/"));
    // Each use of the sub-sheet is a page of its own.
    expect(await fields(withRefs({}), "/ChanB/")).toEqual(await fields(literally("sub.kicad_sch", "[1,2,3]"), "/ChanB/"));
  });

  it("honours the project's own page, short form, prefix and suffix settings", async () => {
    const settings = { intersheets_ref_own_page: false, intersheets_ref_prefix: "(", intersheets_ref_suffix: ")" };

    expect(await fields(withRefs(settings), "/ChanA/")).toEqual(await fields(literally("sub.kicad_sch", "(1,3)"), "/ChanA/"));
    expect(await fields(withRefs({ intersheets_ref_short: true }), "/")).toEqual(await fields(literally("mini.kicad_sch", "[1..3]"), "/"));
  });

  it("draws a project that does not show them exactly as before", async () => {
    const loaded = await load();
    const shown = await fields({}, "/");

    // The field is in the file and hidden, and the project's settings leave it so.
    expect(loaded.project.settings.drawing.intersheetRefsShow).toBe(false);
    expect(shown).not.toEqual(await fields(withRefs({}), "/"));
    expect(await fields(withRefs({ intersheets_ref_show: false }), "/")).toEqual(shown);
  });
});

/*
 * The mini project has the Default class alone. Here it is given a class
 * of its own, green and twice as wide, for the nets a pattern or a flag
 * names.
 */
describe("net classes in the viewer", () => {
  const pro = JSON.parse(readMini("mini.kicad_pro")!) as { net_settings: { classes: Record<string, unknown>[] } };
  const FAST = { name: "Fast", wire_width: 12, bus_width: 24, line_style: 0, schematic_color: "rgba(0, 132, 0, 1.000)" };
  const withClass = (netSettings: Record<string, unknown>, cls: Record<string, unknown> = FAST) => ({
    "mini.kicad_pro": JSON.stringify({ ...pro, net_settings: { ...pro.net_settings, classes: [...pro.net_settings.classes, cls], ...netSettings } }),
  });
  /** How the root sheet's wires are drawn, by the name of their net: each net's roles and widths. */
  const wires = async (files: Record<string, string>) => {
    const loaded = await load(files);
    const scene = schematicScene(loaded, loaded.project.instances[0]!);
    const byNet = new Map<string, Set<string>>();
    for (const batch of scene.list.layers.get("wire") ?? []) {
      const name = loaded.netlist.nets[batch.net]?.name ?? "";
      byNet.set(name, (byNet.get(name) ?? new Set()).add(`${batch.role} ${batch.width}`));
    }
    return byNet;
  };

  it("draws the wires of a net in its class's colour and width, where a pattern names the net", async () => {
    const drawn = await wires(withClass({ netclass_patterns: [{ netclass: "Fast", pattern: "CL?" }] }));

    expect([...drawn.get("CLK")!]).toEqual(["rgba:0,132,0,1 0.3048"]);
    // Every other net is as it was.
    for (const [name, styles] of drawn) if (name !== "CLK") expect([...styles]).toEqual(["wire 0.1524"]);
  });

  it("takes the class from a flag on the net's wire, with no pattern at all", async () => {
    const sheet = readMini("mini.kicad_sch")!;
    const wire = `(wire (pts (xy 223.52 101.6) (xy 231.14 101.6))`;
    expect(sheet).toContain(wire);
    const flag = `(netclass_flag "" (length 2.54) (shape round) (at 231.14 101.6 0) (effects (font (size 1.27 1.27)) (justify left bottom)) (uuid "00000000-0000-4000-8000-0000000000f1") (property "Netclass" "Fast" (at 231.14 99 0) (effects (font (size 1.27 1.27)) (justify left))))`;
    const drawn = await wires({ ...withClass({}), "mini.kicad_sch": sheet.replace(wire, `${flag}\n  ${wire}`) });

    expect([...drawn.get("/VOUT")!]).toEqual(["rgba:0,132,0,1 0.3048"]);
    expect([...drawn.get("CLK")!]).toEqual(["wire 0.1524"]);
  });

  it("draws a project whose classes say nothing of colour exactly as before", async () => {
    const plain = await wires({});

    expect(new Set([...plain.values()].flatMap((styles) => [...styles]))).toEqual(new Set(["wire 0.1524"]));
    // A class with KiCad's "no colour" and the Default widths changes nothing, whichever nets are in it.
    const unset = { ...FAST, wire_width: 6, schematic_color: "rgba(0, 0, 0, 0.000)" };
    expect(await wires(withClass({ netclass_patterns: [{ netclass: "Fast", pattern: "*" }] }, unset))).toEqual(plain);
  });

  it("never draws a colour or a width as a project file has it: out of range, they are held or left", async () => {
    const odd = { ...FAST, wire_width: -5, schematic_color: "rgba(999, -20, 12.6, 7)" };
    const drawn = await wires(withClass({ netclass_patterns: [{ netclass: "Fast", pattern: "CLK" }] }, odd));

    expect([...drawn.get("CLK")!]).toEqual(["rgba:255,0,13,1 0.1524"]);
  });
});

/*
 * Two variables every KiCad text may use were written out as they stand:
 * the project's name was known to no resolver, and the date had a place in
 * the drawing's variables that nothing ever filled.
 */
describe("a text that names the project, or today", () => {
  // The date only: the loader's promises and timers run as they are.
  beforeAll(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 27, 9, 30), doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setInterval", "clearInterval", "setTimeout", "clearTimeout", "queueMicrotask", "performance", "hrtime"] });
  });
  afterAll(() => {
    jest.useRealTimers();
  });

  const NOTE = /\(text "Mini fixture: [^"]*"/;
  /** The root sheet with its one note saying `text`. */
  const withNote = (text: string) => {
    const source = readMini("mini.kicad_sch")!;
    expect(source).toMatch(NOTE);
    return { "mini.kicad_sch": source.replace(NOTE, `(text "${text}"`) };
  };
  const notes = async (text: string) => {
    const loaded = await load(withNote(text));
    return (schematicScene(loaded, loaded.project.instances[0]!).list.layers.get("notes") ?? []).flatMap((batch) => batch.shapes);
  };
  const silk = async (text: string) => {
    const board = BOARD.replace(/\)$/, ` (gr_text "${text}" (at 40 40) (layer "F.Cu") (effects (font (size 1 1) (thickness 0.15)))))`);
    const picture = paintBoardPicture(await load({ "mini.kicad_pcb": board }), "front")!;
    return (picture.list.layers.get("F.Cu") ?? []).flatMap((batch) => batch.shapes);
  };

  it("writes the project's name on a sheet", async () => {
    expect(await notes("${PROJECTNAME}")).toEqual(await notes("mini"));
    expect(await notes("${PROJECTNAME}")).not.toEqual(await notes("${NOPE}"));
  });

  it("writes the day the sheet is drawn on, as KiCad writes a date", async () => {
    expect(await notes("${CURRENT_DATE}")).toEqual(await notes("2026-12-27"));
  });

  it("writes both on the board", async () => {
    expect(await silk("${PROJECTNAME} ${CURRENT_DATE}")).toEqual(await silk("mini 2026-12-27"));
    expect((await silk("${PROJECTNAME} ${CURRENT_DATE}")).length).toBeGreaterThan(0);
  });
});
