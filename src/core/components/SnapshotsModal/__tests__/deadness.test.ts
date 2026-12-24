/**
 * `core/components/SnapshotsModal/` has no consumers.
 *
 * Three files, ~485 lines, a complete snapshots UI — and every tool that has
 * snapshots (character editor, binary editor) built its own modal instead. The
 * behaviour is now covered by `core/components/__tests__/overlays.test.tsx`,
 * which is worth having only if the deadness is a fact rather than a comment,
 * because the day someone wires it up is the day those tests start mattering.
 *
 * A type divergence was the reason nobody could adopt it as it stood:
 * `ISnapshotStorageBase` — what every tool's storage layer actually produces —
 * stores `createdAt` as an epoch number, while this folder's own `SnapshotBase`
 * declared `string | Date`. The folder now takes the stores' type and declares
 * none of its own, which the second test holds it to. The modal is still
 * unused: porting a tool's dialog onto it changes what that dialog looks like.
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

  it("takes the snapshot type the tools' stores keep, and declares none of its own", () => {
    const storageType = readFileSync(path.join(root, "src", "core", "lib", "storage", "snapshotInterfaces.ts"), "utf8");
    expect(storageType).toMatch(/createdAt:\s*number/);

    for (const file of ["types.ts", "SnapshotsModal.tsx", "SnapshotListItem.tsx"]) {
      const source = readFileSync(path.join(root, OWN_FOLDER, file), "utf8");
      expect({ file, usesTheStoresType: /import type \{ SnapshotBase \} from "@\/core\/lib\/storage\/snapshotInterfaces"/.test(source) }).toEqual({ file, usesTheStoresType: true });
      expect({ file, declaresItsOwn: /interface SnapshotBase\b|createdAt:/.test(source) }).toEqual({ file, declaresItsOwn: false });
    }
  });
});
