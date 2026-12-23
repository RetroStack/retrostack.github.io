/**
 * The tips' images against the service worker's precache list.
 *
 * The service worker downloads every path on its list when it installs, for
 * every visitor, whether or not they ever open the tips. A path on that list
 * that no tip shows is bytes spent on nothing, and nothing else would notice:
 * the file exists, so the install succeeds.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TIPS_CATEGORIES } from "../content";

const tipImages = new Set(
  TIPS_CATEGORIES.flatMap((category) => category.tips.map((tip) => tip.image)).filter(
    (image): image is string => typeof image === "string",
  ),
);

const precachedTipImages = [
  ...readFileSync(join(process.cwd(), "public/sw.js"), "utf8").matchAll(/"(\/images\/tips\/[^"]+)"/g),
].map((match) => match[1]);

describe("the tips' images", () => {
  it("are what the service worker precaches from the tips folder, and nothing more", () => {
    // Guards the list itself: an empty match would pass the check below vacuously.
    expect(precachedTipImages.length).toBeGreaterThan(0);

    expect(precachedTipImages.filter((path) => !tipImages.has(path))).toEqual([]);
  });
});
