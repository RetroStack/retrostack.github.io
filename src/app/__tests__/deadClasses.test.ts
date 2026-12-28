/**
 * Class names that look like Tailwind's and make no CSS.
 *
 * A color with two opacities ("bg-retro-cyan/30/60") is not a class, and
 * neither is a color the theme never had ("retro-yellow"). Each drew nothing,
 * and nothing complained: the IDE's memory map had a ROM block with no color,
 * its project rows no hover, and a pinned card no ring.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const SOURCES = globSync("src/**/*.{ts,tsx,css}", { cwd: root }).filter((file) => !file.includes("__tests__"));

/** Every place in the site's sources that `pattern` finds, as file:line. */
function found(pattern: RegExp): string[] {
  return SOURCES.flatMap((file) =>
    readFileSync(path.join(root, file), "utf8")
      .split("\n")
      .flatMap((line, index) => (pattern.test(line) ? [`${file}:${index + 1}`] : [])),
  );
}

it("reads the site's sources", () => {
  expect(SOURCES.length).toBeGreaterThan(1000);
});

it("gives no color two opacities", () => {
  // A utility, a color, and then one opacity too many: bg-retro-grid/30/50.
  expect(found(/\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|shadow|divide|decoration|accent|caret)-[a-z][a-z0-9-]*\/\d+\/\d+/)).toEqual([]);
});

it("names no color the theme does not have", () => {
  expect(found(/retro-yellow/)).toEqual([]);
});
