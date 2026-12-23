import { expect, test } from "./support/fixtures";
import { gotoSettled } from "./support/settle";
import { callAgentTool, installWebMcp, waitForAgentTools } from "./support/webmcp";
import { chromiumOnly } from "./support/projects";

/** ROM Export's agent tools in the browser, through WebMCP, over the real character library. */

const TOOLS = ["romexport_export_roms", "romexport_get_export", "romexport_list_roms", "romexport_set_options", "romexport_set_roms", "romexport_set_view"];

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "WebMCP ships in Chromium");
  await installWebMcp(page);
  await gotoSettled(page, "/tools/rom-export/");
  await waitForAgentTools(page, TOOLS);
});

test("chooses two built-in sets, exports them as JSON, and walks the wizard to its last step", async ({ page }) => {
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 2 });
  const [first, second] = (listed.result as { available: { id: string; name: string }[] }).available;
  expect(first).toBeDefined();
  expect(second).toBeDefined();

  const chosen = await callAgentTool(page, "romexport_set_roms", { add: [first!.id, second!.id] });
  expect((chosen.result as { chosen: { id: string }[] }).chosen.map((rom) => rom.id)).toEqual([first!.id, second!.id]);
  await expect(page.getByText(/^2 ROMs · /)).toBeVisible();

  expect(await callAgentTool(page, "romexport_set_options", { format: "json", json: { prettyPrint: false } })).toMatchObject({ ok: true, result: { format: "json", options: { prettyPrint: false } } });
  // Text comes back a page at a time; an agent reads on from each page's nextOffset.
  let text = "";
  for (let offset: number | null = 0; offset !== null; ) {
    const exported = await callAgentTool(page, "romexport_export_roms", { offset });
    expect(exported).toMatchObject({ ok: true, result: { downloaded: false } });
    const pageOf = exported.result as { text: string; nextOffset: number | null };
    text += pageOf.text;
    offset = pageOf.nextOffset;
  }
  expect(JSON.stringify(JSON.parse(text))).toContain(first!.name);

  expect(await callAgentTool(page, "romexport_set_view", { step: 4 })).toEqual({ ok: true, result: { step: 4, stepName: "Export" } });
  await expect(page.getByRole("button", { name: /Download/ })).toBeVisible();
});

test("starts a built-in set's export from the byte layout the set is stored with", async ({ page }) => {
  // Every built-in set is stored padded on the left.
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 200 });
  const builtIn = (listed.result as { available: { id: string; builtIn?: boolean }[] }).available.find((set) => set.builtIn);
  expect(builtIn).toBeDefined();

  expect(await callAgentTool(page, "romexport_set_roms", { add: [builtIn!.id] })).toMatchObject({ ok: true });

  // It was right padding whatever the set said, which shifts the rows of a set narrower than its bytes.
  const read = await callAgentTool(page, "romexport_get_export", {});
  expect(read).toMatchObject({ ok: true, result: { format: "binary", options: { padding: "left" } } });
  expect(read.result).not.toHaveProperty("byteLayoutNote");
});

/*
 * A sheet exported with a transparent background carries its ink and nothing
 * else. The importer laid every image over white before reading it, and was
 * told the ink's polarity against a background the sheet does not have: white
 * ink came back as solid blocks, and dark ink on a dark setting inverted.
 */
test("re-imports a PNG exported with a transparent background as the glyphs it was drawn from", async ({ page }) => {
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 1 });
  const [set] = (listed.result as { available: { id: string }[] }).available;
  expect(await callAgentTool(page, "romexport_set_roms", { add: [set!.id] })).toMatchObject({ ok: true });

  /** The sheet as exported with these PNG options, small enough to come back inline. */
  const sheet = async (png: Record<string, unknown>) => {
    expect(await callAgentTool(page, "romexport_set_options", { format: "png", png: { scale: 1, showGrid: false, bloom: false, scanlines: false, ...png } })).toMatchObject({ ok: true });
    const exported = await callAgentTool(page, "romexport_export_roms", {});
    expect(exported).toMatchObject({ ok: true });
    return (exported.result as { base64: string }).base64;
  };
  const opaque = await sheet({ transparent: false });
  const whiteInk = await sheet({ transparent: true });
  const darkInkOnDark = await sheet({ transparent: true, foregroundColor: "#202020", backgroundColor: "#000000" });
  expect(whiteInk).not.toBe(opaque);

  await gotoSettled(page, "/tools/character-rom-editor/import/image/");
  await waitForAgentTools(page, ["charrom_go_to", "charrom_import_image"]);
  const glyphs = async (base64: string) => {
    const read = await callAgentTool(page, "charrom_import_image", { file: { name: "sheet.png", base64 }, preview: true, glyphLimit: 64 });
    expect(read).toMatchObject({ ok: true });
    return (read.result as { characters: number; glyphs: { rows: string[] }[] });
  };

  const original = await glyphs(opaque);
  // The premise: the opaque sheet reads back as glyphs, some lit and some not.
  const ink = original.glyphs.flatMap((glyph) => glyph.rows).join("");
  expect(ink).toContain("#");
  expect(ink).toContain(".");

  expect(await glyphs(whiteInk)).toEqual(original);
  expect(await glyphs(darkInkOnDark)).toEqual(original);
});


test("exports two sets as a zip of one source file each", async ({ page }) => {
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 2 });
  const [first, second] = (listed.result as { available: { id: string; name: string }[] }).available;
  expect(await callAgentTool(page, "romexport_set_roms", { add: [first!.id, second!.id] })).toMatchObject({ ok: true });
  expect(await callAgentTool(page, "romexport_set_options", { format: "source-code", sourceCode: { multiRomOutput: "separate-zip" } })).toMatchObject({ ok: true });

  const exported = await callAgentTool(page, "romexport_export_roms", {});
  expect(exported).toMatchObject({ ok: true, result: { name: expect.stringMatching(/\.zip$/) } });

  // A zip's local file headers start PK\x03\x04: one to an entry.
  const archive = Buffer.from((exported.result as { base64: string }).base64, "base64");
  expect(archive.subarray(0, 4).toString("latin1")).toBe("PK\u0003\u0004");
  expect(archive.toString("latin1").split("PK\u0003\u0004").length - 1).toBe(2);
});

/*
 * One PNG of several sets was drawn in cells of the first set's size and
 * carried no word of its grid, so a taller set lost its lower rows and the
 * sheet came back in through the importer as a guess.
 */
test("re-imports one PNG of two sets of different heights, with every character whole", async ({ page }) => {
  const listed = await callAgentTool(page, "romexport_list_roms", { limit: 200 });
  const available = (listed.result as { available: { id: string; characters: number; size: number }[] }).available;
  // Bytes to a character: the height, for a set no wider than a byte.
  const rowsOf = (set: { characters: number; size: number }) => set.size / set.characters;
  const short = available.find((set) => rowsOf(set) === 8 && set.characters <= 128)!;
  const tall = available.find((set) => rowsOf(set) > 8 && rowsOf(set) <= 16 && set.characters <= 128)!;
  expect(short).toBeDefined();
  expect(tall).toBeDefined();

  expect(await callAgentTool(page, "romexport_set_roms", { add: [short.id, tall.id] })).toMatchObject({ ok: true });
  expect(await callAgentTool(page, "romexport_set_options", { format: "png", png: { scale: 1, showGrid: false, bloom: false, scanlines: false, multiRomOutput: "combined" } })).toMatchObject({ ok: true });
  const exported = await callAgentTool(page, "romexport_export_roms", {});
  expect(exported).toMatchObject({ ok: true, result: { name: expect.stringMatching(/\.png$/) } });

  await gotoSettled(page, "/tools/character-rom-editor/import/image/");
  await waitForAgentTools(page, ["charrom_go_to", "charrom_import_image"]);
  const read = await callAgentTool(page, "charrom_import_image", { file: { name: "both.png", base64: (exported.result as { base64: string }).base64 }, preview: true, glyphLimit: 1 });

  // Every character of both sets, in cells as tall as the taller set's.
  expect(read).toMatchObject({ ok: true, result: { characters: short.characters + tall.characters, height: rowsOf(tall) } });
});
