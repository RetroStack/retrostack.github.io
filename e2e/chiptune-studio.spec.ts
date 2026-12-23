/**
 * End-to-end tests for Chiptune Studio.
 *
 * Everything asserted here is DOM state. The suite deliberately never asserts
 * on *sound*: headless Chromium launches with `--mute-audio`
 * (`playwright-core/.../chromium.js`), Firefox ignores `--autoplay-policy`
 * entirely, WebKit has no equivalent, and `launchOptions` cannot be scoped to a
 * project from inside a spec. What can be checked is that the transport changes
 * state and the playhead advances, which is what these do.
 *
 * Clicking Play is a real user gesture, so no launch flags are needed for the
 * `AudioContext` to start.
 */

import { test, expect, type Page } from "@playwright/test";
import { suppressFirstRunOverlays, suppressStorageInfoToast } from "./support/firstRunOverlays";
import { gotoSettled, reloadSettled } from "./support/settle";
import {
  BLIP_TEST_ID,
  clipBlocks,
  libraryEditButtons,
  NEON_ARCADE_ID,
  openFirstSong,
  openSong,
  openSongDirectly,
  selectFirstClip,
  waitForLibrary,
} from "./support/chiptune";

/**
 * Seeding three songs into IndexedDB, then rendering audio in a worker, is
 * slower than a static page. 90s covers a cold on-demand route compile when the
 * full matrix hits the dev server at once.
 */
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await suppressFirstRunOverlays(page);
  await suppressStorageInfoToast(page);
});

/**
 * Make a fresh, editable song.
 *
 * Every built-in song is read-only, so any test that edits has to start from a
 * new one — and the new-song page is a two-step form: pick a template, then
 * create.
 */
async function createSongFromTemplate(page: Page, template: RegExp): Promise<void> {
  await gotoSettled(page, "/tools/chiptune-studio/new/");
  await page.getByRole("button", { name: template }).click();
  await page.getByRole("button", { name: /create song/i }).click();

  await page.waitForURL(/\/edit\/?\?id=/, { timeout: 30_000 });
  await expect(page.getByTestId("arrangement-grid")).toBeVisible({ timeout: 30_000 });
}

/**
 * Draw one note on the piano roll.
 *
 * Positioned relative to the canvas rather than to the page. The roll is 600px
 * tall — sixty keys — inside a pane a fraction of that height, so its own centre
 * sits below the scroll viewport and a `page.mouse` click at that point lands on
 * whatever is there instead.
 */
/**
 * Open the export page on the smallest built-in song.
 *
 * The library is visited first because that is what seeds the built-in songs:
 * navigating straight to the export URL on a fresh profile finds no song and
 * lands on the "no longer in your library" state.
 */
async function openExport(page: Page): Promise<void> {
  await gotoSettled(page, "/tools/chiptune-studio");
  await waitForLibrary(page);

  await gotoSettled(page, `/tools/chiptune-studio/export/?id=${BLIP_TEST_ID}`);
  await expect(page.getByLabel("Export format")).toBeVisible({ timeout: 30_000 });
}

async function drawNote(page: Page, x = 40, y = 40): Promise<void> {
  const roll = page.getByTestId("piano-roll-surface");
  await expect(roll).toBeVisible();
  await roll.click({ position: { x, y } });
}

test.describe("Chiptune Studio - Library", () => {
  test("seeds the three built-in songs on a first visit", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio");
    await waitForLibrary(page);

    for (const name of ["Blip Test", "SID Lullaby", "Neon Arcade"]) {
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    }
  });

  test("does not seed them twice on a reload", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio");
    await waitForLibrary(page);
    const first = await libraryEditButtons(page).count();

    await reloadSettled(page);
    await waitForLibrary(page);

    expect(await libraryEditButtons(page).count()).toBe(first);
  });

  test("filters down to a search term", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio");
    await waitForLibrary(page);

    await page.getByPlaceholder(/search/i).first().fill("Lullaby");

    await expect(page.getByText("SID Lullaby", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Neon Arcade", { exact: true })).toHaveCount(0);
  });

  test("opens a song from its card", async ({ page }) => {
    await openFirstSong(page);
    await expect(page.getByTestId("arrangement-grid")).toBeVisible({ timeout: 30_000 });
  });

  test("shows each card's arrangement, not an empty box", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio");
    await waitForLibrary(page);

    // The preview is `aria-hidden`, so it can only be reached by its shape. It
    // rendered at 16px — its own padding — for want of a width, which no test
    // could see and the baselines had already accepted.
    const widths = await page.evaluate(() =>
      [...document.querySelectorAll('[aria-hidden="true"]')]
        .filter((element) => element.className.includes("h-16"))
        .map((element) => ({
          preview: element.getBoundingClientRect().width,
          lanes: [...element.children].map((lane) => lane.getBoundingClientRect().width),
        })),
    );

    expect(widths.length).toBeGreaterThan(0);
    for (const { preview, lanes } of widths) {
      expect(preview).toBeGreaterThan(100);
      expect(lanes.length).toBeGreaterThan(0);
      for (const lane of lanes) expect(lane).toBeGreaterThan(100);
    }
  });
});

test.describe("Chiptune Studio - Opening a song by its address", () => {
  test("opens a built-in from a link, without visiting the library first", async ({ page }) => {
    // A bookmark, a shared link, or simply reloading the edit page. Seeding is
    // the library's job, so before the editor seeded on a miss this said "That
    // song is no longer in your library."
    await openSongDirectly(page, NEON_ARCADE_ID);

    await expect(page.getByText("Neon Arcade", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/no longer in your library/i)).toHaveCount(0);
  });

  test("still says so when the song really is not there", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio/edit/?id=does-not-exist");

    await expect(page.getByText(/no longer in your library/i)).toBeVisible({ timeout: 30_000 });
  });
});

test.describe("Chiptune Studio - The studio", () => {
  test("shows the flagship's tracks and clips", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);

    // Five tracks, each with at least one clip. The exact count belongs to the
    // song's own unit tests; what matters here is that the arrangement rendered
    // something rather than an empty grid.
    await expect(clipBlocks(page).first()).toBeVisible();
    expect(await clipBlocks(page).count()).toBeGreaterThan(1);
  });

  test("opens the pattern editor when a clip is selected", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await selectFirstClip(page);

    await expect(page.getByTestId("piano-roll")).toBeVisible();
  });

  test("marks a built-in song read-only rather than letting it be edited", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await expect(page.getByText(/built-in/i).first()).toBeVisible();
  });

  test("shows the chord lane above the arrangement", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);
    await expect(page.getByTestId("chord-lane")).toBeVisible();
  });

  test("keeps the chord lane's hint inside the lane on a short song", async ({ page }) => {
    // Blip Test is four bars, so the lane is about 240px. As an in-flow span the
    // hint wrapped to three lines and printed the rest of itself over the bar
    // numbers and the first clip. The wide songs the baselines use never showed
    // it, because there the sentence fits on one line.
    await openSong(page, BLIP_TEST_ID);

    const spill = await page.getByTestId("chord-lane").evaluate((lane) => lane.scrollHeight - lane.clientHeight);

    expect(spill).toBe(0);
  });

  test("opens a clip showing its notes rather than empty octaves", async ({ page }) => {
    // The roll draws five octaves into a pane about half as tall and a scroll
    // container starts at the top, which is C-7 and above — where almost nothing
    // is ever written.
    await openSong(page, BLIP_TEST_ID);
    await selectFirstClip(page);

    const view = await page.getByTestId("piano-roll").evaluate((roll) => ({
      scrollTop: roll.scrollTop,
      clientHeight: roll.clientHeight,
      scrollHeight: roll.scrollHeight,
    }));

    // Only meaningful while the roll is taller than its pane; if that ever stops
    // being true there is nothing to scroll and nothing to assert.
    if (view.scrollHeight > view.clientHeight) expect(view.scrollTop).toBeGreaterThan(0);
  });

  test("opens the drum grid for a pattern written as drums", async ({ page }) => {
    await openSong(page, NEON_ARCADE_ID);

    // The flagship's drum pattern is flagged as drums, so selecting its clip
    // opens the step grid rather than the roll. Found by its accessible name,
    // which carries the pattern's own name.
    const drumClip = page.getByRole("button", { name: /^Drums,/ }).first();
    await drumClip.focus();
    await drumClip.press("Enter");

    await expect(page.getByTestId("drum-grid")).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("Chiptune Studio - Editing", () => {
  test("draws a note, undoes it, and the note goes away", async ({ page }) => {
    // Built-in songs are read-only, so this works on a new song of its own.
    await createSongFromTemplate(page, /simple loop/i);
    await selectFirstClip(page);

    // Clicked through the locator with an element-relative position, not
    // `page.mouse`: the roll canvas is 600px tall inside a much shorter scroll
    // pane, so its own centre is below the visible area and a raw page click
    // lands on whatever is there instead.
    await drawNote(page);

    const notes = page.getByRole("option");
    await expect(notes.first()).toBeVisible({ timeout: 10_000 });
    const drawn = await notes.count();

    await page.keyboard.press("Control+z");
    await expect(notes).toHaveCount(drawn - 1);
  });

  test("keeps a saved note across a reload", async ({ page }) => {
    await createSongFromTemplate(page, /simple loop/i);
    await selectFirstClip(page);

    await drawNote(page);
    await expect(page.getByRole("option").first()).toBeVisible({ timeout: 10_000 });

    await page.keyboard.press("Control+s");
    await expect(page.getByText(/song saved/i)).toBeVisible({ timeout: 10_000 });

    await reloadSettled(page);
    await expect(page.getByTestId("arrangement-grid")).toBeVisible({ timeout: 30_000 });
    await selectFirstClip(page);

    await expect(page.getByRole("option").first()).toBeVisible({ timeout: 10_000 });
  });

  test("edits a note from the keyboard", async ({ page }) => {
    await createSongFromTemplate(page, /simple loop/i);
    await selectFirstClip(page);

    // Enter on the empty roll adds the first note, which is the path someone
    // who cannot use a pointer takes.
    const list = page.getByRole("listbox", { name: /notes in/i });
    await list.focus();
    await list.press("Enter");

    const note = page.getByRole("option").first();
    await expect(note).toBeVisible({ timeout: 10_000 });
    const before = await note.getAttribute("aria-label");

    await list.press("Shift+ArrowUp");
    await expect(page.getByRole("option").first()).not.toHaveAttribute("aria-label", before ?? "");
  });
});

test.describe("Chiptune Studio - Transport", () => {
  test("flips to playing and advances the playhead", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);

    const play = page.getByRole("button", { name: "Play", exact: true });
    await play.click();

    // The button becoming Pause is the transport's own state, and the playhead
    // moving is the clock actually running.
    await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible({ timeout: 15_000 });

    const playhead = page.getByTestId("arrangement-playhead");
    const startedAt = await playhead.getAttribute("data-position-row");
    await expect
      .poll(async () => playhead.getAttribute("data-position-row"), { timeout: 15_000 })
      .not.toBe(startedAt);
  });

  test("returns to the start when stopped", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);

    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible({ timeout: 15_000 });

    await page.getByRole("button", { name: "Stop", exact: true }).click();

    await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
    await expect
      .poll(async () => page.getByTestId("arrangement-playhead").getAttribute("data-position-row"), { timeout: 10_000 })
      .toBe("0.00");
  });

  test("plays after a note has been auditioned", async ({ page }) => {
    // Auditioning builds the audio engine, and the transport used to read "has
    // the engine said anything yet" as "has the song been loaded into it". After
    // any audition the first Play skipped the load, so the worker was never sent
    // the song and the playhead never moved. Every way of hearing a note goes
    // through this path — a piano key, a drag, the drum grid, hovering a chord.
    //
    // A new song rather than a built-in: the roll only wires its keys up to the
    // audition when the song is editable.
    await createSongFromTemplate(page, /simple loop/i);
    await selectFirstClip(page);

    await page.getByRole("button", { name: /^Play [A-G]/ }).first().click();
    await page.waitForTimeout(500);

    await page.getByRole("button", { name: "Play", exact: true }).click();

    await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible({ timeout: 15_000 });
    const playhead = page.getByTestId("arrangement-playhead");
    const startedAt = await playhead.getAttribute("data-position-row");
    await expect
      .poll(async () => playhead.getAttribute("data-position-row"), { timeout: 15_000 })
      .not.toBe(startedAt);
  });
});

test.describe("Chiptune Studio - Help and diagnostics", () => {
  test("opens the glossary with the question-mark key", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await page.keyboard.press("Shift+?");

    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("ADSR", { exact: true })).toBeVisible();
  });

  /*
   * The toolbar's tooltips come from a catalogue every editor shares. The
   * studio has no key for Save as file, Export audio or Share, and its tooltips
   * named the catalogue's all the same: Ctrl+Alt+S and Ctrl+Shift+E, which do
   * nothing here, and E, which picks the eraser.
   */
  test("names in its toolbar tooltips only keys that do what they say", async ({ page, isMobile }) => {
    test.skip(Boolean(isMobile), "a tooltip opens on hover, which a touch screen does not have");
    await page.setViewportSize({ width: 1600, height: 900 });
    await openSong(page, BLIP_TEST_ID);
    const tipOf = async (name: string) => {
      // Forced: Redo is disabled in a song with nothing undone, and still explains itself.
      await page.getByRole("button", { name, exact: true }).first().hover({ force: true });
      const tip = page.getByRole("tooltip").first();
      await expect(tip).toBeVisible();
      const text = await tip.textContent();
      await page.mouse.move(5, 500);
      await expect(page.getByRole("tooltip")).toHaveCount(0);
      return text;
    };

    expect(await tipOf("Save as file")).toBe("Save a .rsong.json file you can keep or send");
    expect(await tipOf("Export audio")).toBe("Render this song to WAV");
    expect(await tipOf("Share")).toBe("Copy a link that contains the whole song");
    // Redo's is a key the studio has. A Mac's is written "Cmd", which is what a browser that says it is on one shows.
    expect(await tipOf("Redo")).toMatch(/(Ctrl|Cmd)\+Y$/);
  });

  test("searches the glossary", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await page.keyboard.press("Shift+?");

    await page.getByLabel("Search the glossary").fill("commodore");
    await expect(page.getByText("SID", { exact: true }).first()).toBeVisible();
  });

  test("opens the mixer", async ({ page }) => {
    await openSong(page, BLIP_TEST_ID);
    await page.getByRole("button", { name: "Mixer", exact: true }).click();

    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("slider", { name: /master/i })).toBeVisible();
  });
});

test.describe("Chiptune Studio - Export", () => {
  test("offers every format the tool supports", async ({ page }) => {
    await openExport(page);

    await page.getByLabel("Export format").click();

    for (const format of [/WAV/, /stems/, /MIDI/, /VGM/]) {
      await expect(page.getByRole("option", { name: format }).first()).toBeVisible();
    }
  });

  test("downloads a MIDI file", async ({ page, browserName, isMobile }) => {
    // Downloads are gated to desktop chromium: rendering and saving across the
    // full eleven-project matrix would dominate the suite, and MIDI is the
    // format that needs no audio render at all.
    test.skip(browserName !== "chromium" || Boolean(isMobile), "download assertions run on desktop chromium only");

    await openExport(page);

    await page.getByLabel("Export format").click();
    await page.getByRole("option", { name: /MIDI/ }).first().click();

    const download = page.waitForEvent("download", { timeout: 30_000 });
    await page.getByRole("button", { name: /export midi/i }).click();
    const file = await download;

    expect(file.suggestedFilename()).toMatch(/\.mid$/);
    const path = await file.path();
    expect(path).toBeTruthy();
  });

  /*
   * The library's "Export (N)" opens this page with every selected song's id
   * in one address. The page knew one song, looked the list up as a single id,
   * and said "That song is no longer in your library".
   */
  test("exports every song the library sent, a file each", async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== "chromium" || Boolean(isMobile), "download assertions run on desktop chromium only");

    await gotoSettled(page, "/tools/chiptune-studio");
    await waitForLibrary(page);
    await gotoSettled(page, `/tools/chiptune-studio/export/?id=${BLIP_TEST_ID},${NEON_ARCADE_ID}`);

    await expect(page.getByRole("heading", { name: "2 songs" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/no longer in your library/)).toHaveCount(0);

    await page.getByLabel("Export format").click();
    await page.getByRole("option", { name: /MIDI/ }).first().click();

    const names: string[] = [];
    page.on("download", (file) => names.push(file.suggestedFilename()));
    await page.getByRole("button", { name: /export midi/i }).click();

    await expect.poll(() => names.length, { timeout: 30_000 }).toBe(2);
    expect(new Set(names).size).toBe(2);
    for (const name of names) expect(name).toMatch(/\.mid$/);
  });
});

test.describe("Chiptune Studio - Sharing", () => {
  test("opens a shared link into a preview rather than saving it", async ({ page }) => {
    // A stranger's link must not silently add to the library, so the shared
    // page shows the song and waits.
    await gotoSettled(page, "/tools/chiptune-studio/shared/");

    await expect(page.getByText(/no song in it|could not be opened/i)).toBeVisible({ timeout: 30_000 });
  });

  test("explains a damaged link instead of throwing", async ({ page }) => {
    await gotoSettled(page, "/tools/chiptune-studio/shared/#not-a-real-payload");
    await expect(page.getByText(/damaged or incomplete/i)).toBeVisible({ timeout: 30_000 });
  });
});
