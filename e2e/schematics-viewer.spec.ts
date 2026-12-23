import { expect, test, type Page } from "@playwright/test";
import {
  LIBRARY,
  REV_G,
  box,
  boardCanvas,
  canvasTooltip,
  centreText,
  clickNearCentre,
  hoverCentre,
  inspector,
  openViewer,
  pane,
  paneBar,
  param,
  prepareViewer,
  schematicCanvas,
  search,
  type PaneName,
} from "./support/schematics";
import { pinTheme } from "./support/theme";
import { chromiumOnly } from "./support/projects";

/**
 * The KiCad Viewer, driven as a user drives it: the original app's browser tests, ported, and the
 * pane bars' layout. One desktop project is enough: the canvases draw the same everywhere, and
 * the phone and touch cases below set their own window and pointer.
 */
test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1600, height: 900 } });

test.beforeEach(async ({ page }, testInfo) => {
  chromiumOnly(testInfo, "one project is enough");
  await prepareViewer(page);
});

test("lists every hosted project in the library and opens one", async ({ page }) => {
  await page.goto(LIBRARY);
  const main = page.locator("main");
  await expect(main.getByRole("heading", { name: /^TRS-80 Model I/ })).toHaveCount(8, { timeout: 60_000 });
  const xrx = main.locator(".card-retro").filter({ has: page.getByRole("heading", { name: "XRX", exact: true }) });
  await xrx.getByRole("button", { name: "Open" }).click();
  await expect(page).toHaveURL(/\/tools\/schematics\/trs80-model-i-xrx-iii\/?$/);
  await expect(boardCanvas(page)).toBeVisible({ timeout: 60_000 });
});

test("finds a pin, lists every pin on its net with the board net, and shows its simulated capture", async ({ page }) => {
  await openViewer(page, REV_G);
  await search(page, "Z40:6");
  const panel = inspector(page);
  await expect(panel.getByText("1 item selected")).toBeVisible();
  for (const [ref, pin] of [["R64", "2"], ["Z40", "6"], ["Z72E", "11"]]) {
    const row = panel
      .getByRole("row")
      .filter({ has: page.getByRole("cell", { name: ref, exact: true }) })
      .filter({ has: page.getByRole("cell", { name: pin, exact: true }) });
    await expect(row).toContainText("/CPU/ZCLK");
  }
  await expect.poll(() => param(page, "select")).toBe("net:/CPU/ZCLK");
  const capture = page.getByRole("img", { name: "Oscilloscope capture: Z80 clock at Z40 pin 6" });
  await expect(capture).toBeVisible();
  await expect(capture).toContainText("Simulated example — not a measurement");
});

test("jumps to the sheet of a net found elsewhere", async ({ page }) => {
  await openViewer(page, REV_G);
  await expect(page.getByRole("navigation", { name: "Sheet path" })).toHaveText("Root");
  await search(page, "Z42:6");
  await expect(page.getByRole("navigation", { name: "Sheet path" })).toContainText("Clock");
  await expect.poll(() => param(page, "sheet")).toBe("/Clock/");
});

test("selects a net by clicking next to its pin, toggles it with Ctrl and adds it with Shift", async ({ page }) => {
  // The link selects Z40 and centres pin 6 in the schematic without selecting its net.
  await openViewer(page, `${REV_G}?select=ref:Z40&pin=Z40:6`);
  const panel = inspector(page);
  await expect(panel.getByText("1 item selected")).toBeVisible();
  await clickNearCentre(page, ["ControlOrMeta"]);
  await expect(panel.getByText("2 items selected")).toBeVisible();
  await expect.poll(() => param(page, "select")).toBe("ref:Z40|net:/CPU/ZCLK");
  await clickNearCentre(page, ["ControlOrMeta"]);
  await expect(panel.getByText("1 item selected")).toBeVisible();
  await clickNearCentre(page, ["Shift"]);
  await clickNearCentre(page, ["Shift"]);
  await expect(panel.getByText("2 items selected")).toBeVisible();
  await clickNearCentre(page);
  await expect(panel.getByText("1 item selected")).toBeVisible();
  await expect.poll(() => param(page, "select")).toBe("net:/CPU/ZCLK");
});

test("closes and reopens panes, and views the board from the back", async ({ page }) => {
  await openViewer(page, REV_G);
  await pane(page, "PCB").getByRole("button", { name: "Close pane" }).click();
  await expect(pane(page, "PCB")).toHaveCount(0);
  await expect(pane(page, "Schematic").getByRole("button", { name: "Close pane" })).toBeDisabled();
  await page.getByRole("button", { name: "PCB", exact: true }).click();
  await expect(pane(page, "PCB")).toBeVisible();
  const viewBack = pane(page, "PCB").getByRole("button", { name: "View back" });
  await viewBack.click();
  await expect(viewBack).toHaveAttribute("aria-pressed", "true");
  await expect(pane(page, "PCB")).toContainText("PCB · Back");
  await expect.poll(() => param(page, "side")).toBe("back");
});

test("restores every view option from a link and keeps the link current", async ({ page }) => {
  await openViewer(page, `${REV_G}?select=net:/CPU/ZCLK&select=ref:Z40&side=back&hide=F.SilkS&panels=inspector,layers&follow=board`);
  await expect(inspector(page).getByText("2 items selected")).toBeVisible();
  await expect(pane(page, "PCB")).toContainText("PCB · Back");
  await expect(pane(page, "PCB").getByRole("button", { name: "View back" })).toHaveAttribute("aria-pressed", "true");
  const layers = page.getByRole("list", { name: "Layers" });
  await expect(layers.getByRole("switch", { name: "F.Silkscreen" })).not.toBeChecked();
  await expect(layers.getByRole("switch", { name: "B.Silkscreen" })).toBeChecked();
  await expect(page.getByRole("navigation", { name: "Sheets" })).toHaveCount(0);
  const schematicFollow = pane(page, "Schematic").getByRole("button", { name: "Follow" });
  await expect(schematicFollow).toHaveAttribute("aria-pressed", "false");
  await schematicFollow.click();
  await expect(schematicFollow).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => param(page, "follow")).toBe("");
  await pane(page, "PCB").getByRole("button", { name: "Zoom to fit" }).click();
  await expect.poll(() => param(page, "fit")).toBe("schematic");
  await page.reload();
  await expect(schematicCanvas(page)).toBeVisible({ timeout: 60_000 });
  await expect(pane(page, "PCB").getByRole("button", { name: "Zoom to fit" })).toHaveAttribute("aria-pressed", "false");
});

test("colours parts from a link's marks, names them on hover, and lets the legend select a suspect and clear them", async ({ page }) => {
  // The pin brings Z19's pad to the middle of the board.
  await openViewer(page, `${REV_G}?mark=suspect:Z19,Z20&mark=tested-good:Z1-18&pin=Z19:1`);
  const legend = page.getByRole("region", { name: "Diagnosis" });
  await expect(legend).toContainText("Suspect2");
  await expect(legend).toContainText("Tested good18");
  const board = boardCanvas(page);
  await hoverCentre(page, board);
  await expect(canvasTooltip(board)).toContainText("Pad Z19:1 · Suspect");
  await legend.getByRole("button", { name: "Z19", exact: true }).click();
  await expect.poll(() => param(page, "select")).toBe("ref:Z19");
  expect(param(page, "mark")).toBe("suspect:Z19-20|tested-good:Z1-18");
  await legend.getByRole("button", { name: "Clear" }).click();
  await expect(legend).toHaveCount(0);
  await expect.poll(() => param(page, "mark")).toBe("");
});

test("opens the sheet of a pad clicked on the board and centres its pin, not the sheet with most of its net", async ({ page }) => {
  // The link centres Z40 pin 14 in both views; Root does not show its net /CPU Gating/ZD0.
  await openViewer(page, `${REV_G}?pin=Z40:14`);
  const sheetPath = page.getByRole("navigation", { name: "Sheet path" });
  await sheetPath.getByRole("button", { name: "Root" }).click();
  await expect(sheetPath).toHaveText("Root");
  const board = boardCanvas(page);
  await hoverCentre(page, board);
  await expect(canvasTooltip(board)).toContainText("Pad Z40:14");
  await board.click();
  // CPU Gating has two of the net's three pins; the pad's own pin is on CPU.
  await expect.poll(() => param(page, "select")).toBe("pcb:/CPU Gating/ZD0");
  await expect.poll(() => param(page, "sheet")).toBe("/CPU/");
  await expect.poll(() => centreText(page, schematicCanvas(page))).toContain("Pin Z40:14");
});

test("centres the board on the pad of a pin clicked in the schematic", async ({ page }) => {
  await openViewer(page, `${REV_G}?pin=Z40:14`);
  const board = boardCanvas(page);
  await hoverCentre(page, board);
  await expect(canvasTooltip(board)).toContainText("Pad Z40:14");
  await board.press("Home");
  // A pixel's move redraws the tooltip for whatever the fitted board has at its centre.
  // The move is made again until it does: one that arrives before the fitted view has been
  // drawn is answered from the view before it, and nothing redraws the tooltip after that.
  let nudge = 0;
  await expect(async () => {
    nudge = nudge === 1 ? 2 : 1;
    await hoverCentre(page, board, nudge);
    await expect(canvasTooltip(board)).not.toContainText("Pad Z40:14", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  await clickNearCentre(page);
  await expect.poll(() => centreText(page, board)).toContain("Pad Z40:14");
});

test("marks the row of the pin a pad click shows, on the pin's own sheet", async ({ page }) => {
  // The link centres Z33 pin 20 in both views; Escape unselects its net and leaves the board there.
  await openViewer(page, `${REV_G}?pin=Z33:20`);
  const board = boardCanvas(page);
  await board.press("Escape");
  await expect(page.locator('tr[aria-current="true"]')).toHaveCount(0);
  // Address Decoder shows the pad's net, /Address Decoder/~{ROMA}, with four of its five pins.
  await page.getByRole("navigation", { name: "Sheets" }).getByRole("button", { name: "Address Decoder", exact: true }).click();
  const current = page.getByRole("navigation", { name: "Sheet path" }).locator('[aria-current="page"]');
  await expect(current).toHaveText("Address Decoder");
  await board.click();
  await expect(current).toHaveText("ROM");
  const marked = inspector(page).locator('tr[aria-current="true"]');
  await expect(marked).toHaveCount(1);
  await expect(marked.getByRole("cell", { name: "Z33", exact: true })).toBeVisible();
  await expect(marked.getByRole("cell", { name: "20", exact: true })).toBeVisible();
});

test("zooms each view in and out about its centre with its own buttons, and fits it again", async ({ page }) => {
  const views = [
    { pane: "Schematic", canvas: schematicCanvas(page), item: "Pin" },
    { pane: "PCB", canvas: boardCanvas(page), item: "Pad" },
  ] as const;
  const button = (view: (typeof views)[number], name: string) => pane(page, view.pane).getByRole("button", { name });
  // Pages open with both views fitted, which Fit view must restore.
  await openViewer(page, `${REV_G}?sheet=/CPU/`);
  const fitted = new Map<string, string>();
  for (const view of views) await expect.poll(async () => fitted.set(view.pane, await centreText(page, view.canvas)).get(view.pane)).not.toBe("");
  // The first click zooms from the fitted board: a spot left of the board comes to lie on it.
  const board = views[1];
  const edge = -0.48 * (await box(board.canvas)).width;
  await hoverCentre(page, board.canvas, edge);
  await expect(canvasTooltip(board.canvas)).toHaveCount(0);
  await button(board, "Zoom in").click();
  await expect.poll(() => centreText(page, board.canvas, edge)).not.toBe("");

  // `fit=` turns Zoom to fit off: the link centres pin 14's net, then shows the pin at 12 px/mm in both views.
  // Pin and pad 15 lie one 2.54 mm pitch below it: D1 under D0, and the next pad of the DIP row.
  await openViewer(page, `${REV_G}?pin=Z40:14&fit=`);
  for (const view of views) {
    await button(view, "Zoom in").click();
    await button(view, "Zoom in").click();
    await expect(view.canvas).toBeFocused();
    // 12 × 1.5² = 27 px/mm. Unzoomed, this spot is two pitches down.
    await expect.poll(() => centreText(page, view.canvas, 0, 2.54 * 27)).toContain(`${view.item} Z40:15`);
    for (let i = 0; i < 3; i++) await button(view, "Zoom out").click();
    // 27 / 1.5³ = 8 px/mm. Still at 27 px/mm, this spot is on pin 14 itself.
    await expect.poll(() => centreText(page, view.canvas, 0, 2.54 * 8)).toContain(`${view.item} Z40:15`);
    await button(view, "Fit view").click();
    await expect.poll(() => centreText(page, view.canvas)).toBe(fitted.get(view.pane));
  }
});

/** A bar's controls as boxes: what follows the title on the left, the centred pair, and the right-hand tools. */
async function barParts(page: Page, name: PaneName) {
  const region = pane(page, name);
  return {
    bar: await box(paneBar(page, name)),
    title: await box(paneBar(page, name).locator(":scope > div").first().locator(":scope > div").first()),
    leading: await box(region.getByRole("button", { name: name === "Schematic" ? "Sheets" : "View back" })),
    pair: await box(region.getByRole("group", { name: "Cross-probing" })),
    firstRight: await box(name === "PCB" ? region.getByRole("button", { name: "Layers" }) : region.getByRole("button", { name: "Close pane" })),
    close: await box(region.getByRole("button", { name: "Close pane" })),
  };
}

/** Each pane's bar keeps the cross-probing pair centred, and each panel toggle by its own side. */
async function expectCentredBars(page: Page) {
  for (const name of ["Schematic", "PCB"] as const) {
    const { bar, title, leading, pair, firstRight, close } = await barParts(page, name);
    expect(Math.abs(pair.x + pair.width / 2 - (bar.x + bar.width / 2))).toBeLessThanOrEqual(1);
    // Sheets right after the sheet path, View back right after "PCB · Front".
    expect(leading.x - (title.x + title.width)).toBeGreaterThanOrEqual(0);
    expect(leading.x - (title.x + title.width)).toBeLessThanOrEqual(8);
    expect(firstRight.x).toBeGreaterThan(pair.x + pair.width);
    expect(close.x + close.width).toBeLessThanOrEqual(bar.x + bar.width);
  }
}

/** At its narrowest a bar may push the pair off-centre, but nothing overlaps and Close stays in the bar. */
async function expectNothingOverlaps(page: Page, name: PaneName) {
  const { bar, leading, pair, firstRight, close } = await barParts(page, name);
  expect(leading.x + leading.width).toBeLessThanOrEqual(pair.x);
  expect(pair.x + pair.width).toBeLessThanOrEqual(firstRight.x);
  expect(close.x + close.width).toBeLessThanOrEqual(bar.x + bar.width);
}

/**
 * Drags the separator between the schematic and the board to one end with its keys: Home shrinks
 * the schematic to its minimum, End the board. A pane's minimum is 200 px with a mouse and wider
 * on a touch screen, whose toggles are larger; either way the pane stops at it.
 */
async function squeeze(page: Page, key: "Home" | "End", minimum: number) {
  const separator = page.locator('[role="separator"][aria-orientation="vertical"]');
  await separator.focus();
  await separator.press(key);
  const narrowed = key === "Home" ? "Schematic" : "PCB";
  await expect.poll(async () => Math.round((await box(pane(page, narrowed))).width)).toBeLessThanOrEqual(minimum + 1);
  return narrowed;
}

test("centres the cross-probing pair in both pane bars, with Sheets and View back by their titles and Layers by Close", async ({ page }) => {
  await openViewer(page, REV_G);
  await expectCentredBars(page);
});

test("keeps every pane bar control apart and inside its bar when a pane is at its narrowest", async ({ page }) => {
  await openViewer(page, REV_G);
  for (const key of ["Home", "End"] as const) {
    const narrowed = await squeeze(page, key, 200);
    await expectNothingOverlaps(page, narrowed);
  }
});

test("colours a pane toggle differently when it is pressed, in both themes", async ({ page }) => {
  for (const theme of ["dark", "light"] as const) {
    await pinTheme(page, theme);
    await openViewer(page, REV_G);
    const follow = pane(page, "Schematic").getByRole("button", { name: "Follow" });
    await expect(follow).toHaveAttribute("aria-pressed", "true");
    const pressed = await follow.evaluate((element) => getComputedStyle(element).color);
    await follow.click();
    await expect(follow).toHaveAttribute("aria-pressed", "false");
    // Away from the button, so its hover colour is not what is measured.
    await page.mouse.move(0, 0);
    await expect.poll(() => follow.evaluate((element) => getComputedStyle(element).color)).not.toBe(pressed);
  }
});

test.describe("on a phone-width window", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("stacks the panes and still centres the pair in each bar", async ({ page }) => {
    await openViewer(page, REV_G);
    const schematic = await box(pane(page, "Schematic"));
    const board = await box(pane(page, "PCB"));
    expect(board.y).toBeGreaterThanOrEqual(schematic.y + schematic.height);
    await expectCentredBars(page);
  });
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true });

  test("gives the pane toggles touch-sized targets that still fit a pane at its narrowest", async ({ page }) => {
    await openViewer(page, REV_G);
    expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
    const follow = await box(pane(page, "Schematic").getByRole("button", { name: "Follow" }));
    expect(follow.height).toBeGreaterThanOrEqual(44);
    for (const key of ["Home", "End"] as const) {
      const narrowed = await squeeze(page, key, 260);
      await expectNothingOverlaps(page, narrowed);
    }
  });
});
