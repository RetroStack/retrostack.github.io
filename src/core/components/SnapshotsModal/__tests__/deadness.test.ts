/**
 * `core/components/SnapshotsModal/` has no consumers.
 *
 * Three files, ~485 lines, a complete snapshots UI — and every tool that has
 * snapshots (character editor, binary editor) built its own modal instead. The
 * behaviour is now covered by `core/components/__tests__/overlays.test.tsx`,
 * which is worth having only if the deadness is a fact rather than a comment,
 * because the day someone wires it up is the day those tests start mattering.
 *
 * The type divergence below is the reason nobody could adopt it as it stands,
 * and is recorded here rather than fixed: `ISnapshotStorageBase` — what every
 * tool's storage layer actually produces — stores `createdAt` as an epoch
 * number, while this folder's `SnapshotBase` declares `string | Date`. Neither
 * is wrong on its own; they simply cannot meet. Whoever adopts the shared modal
 * has to pick one, and this test is where they will find out that they must.
 */
import { globSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const OWN_FOLDER = path.join("src", "core", "components", "SnapshotsModal");

function sourceFiles(): string[] {
  return globSync("src/**/*.{ts,tsx}", { cwd: root })
    .filter((f) => !f.includes("__tests__"))
    .filter((f) => !f.startsWith(OWN_FOLDER));
}

describe("the shared snapshots modal", () => {
  it("is imported by nothing outside its own folder", () => {
    const importers = sourceFiles().filter((file) =>
      /from\s+["'][^"']*components\/SnapshotsModal/.test(readFileSync(path.join(root, file), "utf8")),
    );

    // Not an assertion that it *should* stay dead — an assertion that the
    // moment it stops being dead, someone reads this file.
    expect(importers).toEqual([]);
  });

  it("declares a createdAt its tools' storage layer cannot supply", () => {
    const modalType = readFileSync(path.join(root, OWN_FOLDER, "types.ts"), "utf8");
    const storageType = readFileSync(
      path.join(root, "src", "core", "lib", "storage", "snapshotInterfaces.ts"),
      "utf8",
    );

    expect(modalType).toMatch(/createdAt:\s*string\s*\|\s*Date/);
    expect(storageType).toMatch(/createdAt:\s*number/);
  });
});
