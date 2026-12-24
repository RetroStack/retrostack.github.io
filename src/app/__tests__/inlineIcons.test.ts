/**
 * A core icon is drawn in one place.
 *
 * About a hundred components carried an icon's path as an inline `<svg>` of
 * their own: six close crosses, a dozen chevrons, eleven warning triangles. A
 * fix to an icon then had to be made at every copy, and was not. They use the
 * icon now, and this holds the next one to it.
 *
 * Only icons of a single path are looked for: a path that is one stroke of
 * several (a circle, a line) turns up honestly in drawings that are not icons.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const ICONS = path.join("src", "core", "components", "icons");

/** `d` of every icon function that draws exactly one path, by "Module.IconName". */
function singlePathIcons(): Map<string, string> {
  const paths = new Map<string, string>();
  for (const file of globSync(`${ICONS}/*Icons.tsx`, { cwd: root })) {
    const source = readFileSync(path.join(root, file), "utf8");
    for (const [, name, body] of source.matchAll(/export function (\w+Icon)\([^)]*\) \{([\s\S]*?)\n\}\n/g)) {
      const drawn = [...body.matchAll(/\bd="([^"]+)"/g)].map((match) => match[1]!);
      if (drawn.length === 1 && !/<(rect|circle|line|polyline|polygon|ellipse)\b/.test(body)) {
        if (!paths.has(drawn[0]!)) paths.set(drawn[0]!, `${path.basename(file, ".tsx")}.${name}`);
      }
    }
  }
  return paths;
}

/**
 * Copies that stay, each with its reason.
 */
const KEPT: Record<string, string> = {
  // The notes glyph, drawn finer than the icon draws it; the icon carries its weight on the
  // svg and not on the path, so it cannot be given another one as the others can.
  "src/tools/character-editor/views/edit/modals/NotesModal.tsx": "StatusIcons.NotesIcon",
};

describe("inline copies of core icons", () => {
  const icons = singlePathIcons();

  it("knows the icons it is looking for", () => {
    expect(icons.size).toBeGreaterThan(50);
    expect([...icons.values()]).toEqual(expect.arrayContaining(["ActionIcons.CloseIcon", "NavigationIcons.ChevronDownIcon", "StatusIcons.ErrorIcon", "StatusIcons.InfoIcon"]));
  });

  it("are nowhere outside the icons folder", () => {
    const copies: string[] = [];
    const files = globSync("src/**/*.tsx", { cwd: root }).filter((file) => !file.startsWith(ICONS) && !file.includes("__tests__"));
    expect(files.length).toBeGreaterThan(500);

    for (const file of files) {
      const source = readFileSync(path.join(root, file), "utf8");
      for (const [, d] of source.matchAll(/\bd="([^"]+)"/g)) {
        const icon = icons.get(d!);
        if (icon && KEPT[file.split(path.sep).join("/")] !== icon) copies.push(`${file}: ${icon}`);
      }
    }

    expect(copies).toEqual([]);
  });

  it("keeps no exception that is no longer one", () => {
    for (const [file, icon] of Object.entries(KEPT)) {
      const source = readFileSync(path.join(root, file), "utf8");
      const d = [...icons].find(([, name]) => name === icon)?.[0];

      expect({ file, icon, stillThere: d !== undefined && source.includes(d) }).toEqual({ file, icon, stillThere: true });
    }
  });
});
