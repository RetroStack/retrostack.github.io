/**
 * Where a document opens is written once per tool.
 *
 * Each tool has a helper that says where one of its documents opens. The
 * address was also written out beside it, as a literal, in twenty places:
 * the day a route moves, the helper moves and the literals stay.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

/** The helpers themselves, and the agent's link, which encodes its id. */
const WRITTEN_HERE = new Set([
  "src/tools/binary-editor/lib/library/documentActions.ts",
  "src/tools/character-editor/lib/library/setActions.ts",
  "src/tools/chiptune/lib/toolConfig.ts",
  "src/tools/chiptune/lib/agent/navigation.ts",
]);

describe("an editor's address for a document", () => {
  it("is written by the tool's helper, not beside it", () => {
    const written = globSync("src/tools/{binary-editor,character-editor,chiptune}/**/*.{ts,tsx}", { cwd: root })
      .filter((file) => !file.includes("__tests__") && !WRITTEN_HERE.has(file.split(path.sep).join("/")))
      // The literal, or the edit path constant with the query written after it.
      .filter((file) => /\/edit\/?\?id=|EDIT_PATH\}\/\?id=/.test(readFileSync(path.join(root, file), "utf8")));

    expect(written).toEqual([]);
  });

  it("is what each helper gives", async () => {
    const binary = await import("@/tools/binary-editor/lib/library/documentActions");
    const character = await import("@/tools/character-editor/lib/library/setActions");
    const chiptune = await import("@/tools/chiptune/lib/toolConfig");

    expect(binary.editHref("doc-1")).toBe("/tools/binary-rom-editor/edit?id=doc-1");
    expect(character.editHref("set-1")).toBe("/tools/character-rom-editor/edit?id=set-1");
    // Chiptune's routes are written with their trailing slash.
    expect(chiptune.editHref("song-1")).toBe("/tools/chiptune-studio/edit/?id=song-1");
  });
});
