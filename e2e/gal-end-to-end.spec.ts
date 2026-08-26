import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "@playwright/test";
import { settle } from "./support/settle";
import { gal } from "./support/importedTools";

/**
 * The GAL Assembler, driven the way a person uses it.
 *
 * Before the Chrome audit this tool had no browser coverage beyond "a landmark
 * renders" — 39 lines shared across all seven imported routes — while its own
 * unit tests covered 4 of its 30 source files. Everything the audit found here
 * was in interaction and rendering, none of it visible from a smoke test, and
 * two of the defects were in code that a *green* unit test agreed with.
 *
 * So this drives the whole path: source in, JEDEC out, and every view that
 * claims to explain the result. The compiler itself is known good — all eight
 * fixtures produce byte-identical JEDEC to their goldens — which is what makes
 * it usable as ground truth for the views built on top of it.
 */

const FIXTURES = join(process.cwd(), "src", "tools", "gal", "__tests__", "compiler", "fixtures");

const read = (name: string) => readFileSync(join(FIXTURES, name), "utf8");

/**
 * `simple-gates-gal16v8` is the design the audit traced by hand.
 *
 *   W = A * B * C     three literals
 *   /X = D * E        two, complemented
 *   Y = F + G         two product terms of one literal
 *   Z = H * I + J * K
 *
 * Small enough to reason about, and it exercises AND, OR, an inverted output and
 * a two-term sum — which between them cover every path the fuse tracer takes.
 */
const SIMPLE_GATES = "simple-gates-gal16v8";

test.describe("GAL compile path", () => {
  test("compiles a design to the JEDEC its golden records", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, read(`${SIMPLE_GATES}.pld`));

    expect(await gal.errors(page)).toEqual([]);

    // Byte for byte, including the STX/ETX wrapper and the trailing checksum.
    // The unit suite asserts this against the compiler; this asserts it against
    // what the browser actually renders, which is the thing a user copies.
    const rendered = await gal.jedecText(page);
    expect(rendered).toBe(read(`${SIMPLE_GATES}.jed`).trim());
  });

  test("recompiles when the source changes", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, read(`${SIMPLE_GATES}.pld`));
    const before = await gal.jedecText(page);

    // Same design, one equation inverted. A different fuse map must come out.
    await gal.setSource(page, read(`${SIMPLE_GATES}.pld`).replace(" W = A * B * C", "/W = A * B * C"));

    expect(await gal.errors(page)).toEqual([]);
    expect(await gal.jedecText(page)).not.toBe(before);
  });

  test("names the pins the source declared", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, read(`${SIMPLE_GATES}.pld`));
    await gal.openTab(page, "Pin Table");

    const rows = page.locator("tbody tr");
    // A GAL16V8 is a 20-pin part and every pin is listed, named or not.
    await expect(rows).toHaveCount(20);

    const table = await page.locator("table").first().innerText();
    // Row 1 of the declaration: B C D E F G H I J GND.
    expect(table).toContain("GND");
    expect(table).toContain("VCC");
    // The four outputs.
    for (const output of ["W", "X", "Y", "Z"]) {
      expect(table).toMatch(new RegExp(`\\b${output}\\b`));
    }
  });
});

/**
 * The Internals tab, which the audit found was inverting JEDEC fuse polarity.
 *
 * `0` is an intact link and `1` is blown — the assembler writes it that way and
 * every golden confirms it — but the viewer read it backwards, so every equation
 * and every tooltip was the complement of the truth. Hovering `Pin 18: W` for
 * this very design gave a 29-literal term listing every signal *not* in the
 * equation, `NC` and a self-reference to `W` among them.
 *
 * The unit suite could not catch it: the test helpers encoded the same
 * inversion, so it passed against the bug. This asserts against the rendering.
 */
test.describe("GAL internals view", () => {
  test("reads the equations out of the fuse map", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, read(`${SIMPLE_GATES}.pld`));
    await gal.openTab(page, "Internals");
    await settle(page);

    // W is pin 18, X is pin 17 — second declaration row, counting right to left.
    // The tracer walks the fuse columns in column order, which is the reverse of
    // how the equation was written.
    await page.locator("text", { hasText: "Pin 18: W" }).first().hover();
    await expect(page.getByText("W = C * B * A")).toBeVisible();

    await page.locator("text", { hasText: "Pin 17: X" }).first().hover();
    // Declared as `/X = D * E`, so the OLMC drives the complement — and the
    // polarity line above it has to agree, which was its own audit finding.
    await expect(page.getByText("X = /(D * E)")).toBeVisible();
    await expect(page.getByText("Polarity: LOW")).toBeVisible();
  });

  test("draws far more intact fuses than blown ones", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, read(`${SIMPLE_GATES}.pld`));
    await gal.openTab(page, "Internals");
    await settle(page);

    // The array only draws above 0.5x, and the view opens fitted — well below
    // that for a 20-pin part. `getDetailLevel` also hides blown fuses until
    // 1.5x, so this zooms past both thresholds to see the whole matrix.
    const zoomIn = page.locator('button[title="Zoom in"]');
    for (let i = 0; i < 6; i++) {
      await zoomIn.click();
      await settle(page);
    }

    const dots = await page.evaluate(() => {
      const circles = [...document.querySelectorAll("svg circle")];
      return {
        intact: circles.filter((c) => c.getAttribute("fill") === "#22c55e").length,
        blown: circles.filter((c) => c.getAttribute("stroke") === "#374151").length,
      };
    });

    // The premise: the array is drawn at this zoom.
    expect(dots.intact + dots.blown).toBeGreaterThan(100);

    // An unprogrammed GAL is all intact links; programming blows a few. So the
    // green dots must vastly outnumber the rings — and with the polarity
    // inverted they did exactly the opposite. The audit counted 185 rendered as
    // connected against 1867 actually intact.
    expect(dots.intact).toBeGreaterThan(dots.blown * 4);
  });
});

/**
 * Error reporting, which the audit found pointed at the wrong lines.
 *
 * A GND/VCC misplacement reported the *pin number* as the line number, so an
 * 8-line file said "Line 10:" and Monaco put the squiggle off the end of the
 * document. `GAL16V8` on its own produced 23 identical errors instead of one
 * "Unexpected end of file". Both are line-accuracy defects, which is exactly
 * what a browser test can check and a unit test on the error list cannot.
 */
test.describe("GAL error reporting", () => {
  test("reports one end-of-file error, not one per missing pin", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, "GAL16V8\n");

    const errors = await gal.errors(page);
    // Before: 23 copies of "Syntax error". After: one, saying what is wrong.
    expect(errors.length).toBeLessThan(4);
    expect(errors.join("\n")).toMatch(/end of file/i);
  });

  test("points at the line the mistake is on", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    // GND belongs on pin 10 of a 20-pin part; here it is on pin 3, and the
    // declaration is on line 4. Before the fix this reported "Line 10" — the
    // pin number, passed into the line parameter.
    await gal.setSource(page, ["GAL16V8", "Test", "", "A  B  GND D  E  F  G  H  I  J", "K  L  M  N  O  P  Q  R  S  VCC", "", "L = A * B", ""].join("\n"));

    const errors = await gal.errors(page);
    expect(errors.length).toBeGreaterThan(0);

    // Whatever the message, the line it names has to be a line this file has.
    for (const error of errors) {
      const line = error.match(/Line (\d+)/)?.[1];
      if (line) expect(Number(line)).toBeLessThanOrEqual(8);
    }
  });

  test("says the GAL type is missing rather than one error per character", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    await gal.goto(page);
    await gal.setSource(page, "!!!!\nB C D E F G H I J GND\n");

    const errors = await gal.errors(page);
    expect(errors.length).toBeGreaterThan(0);
    // The lexer emits one error per bad character; the first thing the reader
    // needs is what is actually wrong with the file.
    expect(errors[0]).toMatch(/type of GAL/i);
  });

  test("a broken design does not break the page", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "one project is enough");

    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(m.text());
    });

    await gal.goto(page);

    for (const source of [
      "",
      "GAL16V8",
      "GAL16V8\nname\n\n\n",
      "@@@@\n####\n",
      "GAL16V8\nT\n\nA B C D E F G H I GND\nJ K L M N O P Q R VCC\n\nZ = /(",
    ]) {
      await gal.setSource(page, source);
      // Whatever it makes of the input, the panel still renders.
      await expect(gal.tabStrip(page)).toBeVisible();
    }

    expect(problems).toEqual([]);
  });
});
