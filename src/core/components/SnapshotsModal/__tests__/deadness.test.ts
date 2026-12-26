/**
 * Who uses `core/components/SnapshotsModal/`.
 *
 * Three files, a complete snapshots UI, and for a long time no consumer: the
 * character editor and the binary editor each built a dialog of their own.
 * Chiptune Studio, which had no snapshots dialog to keep, is the first to use
 * it. The other two still have theirs: porting one changes what it looks
 * like, and waits for that to be looked at in a browser.
 *
 * A type divergence was the reason nobody could adopt it as it stood:
 * `ISnapshotStorageBase`, which is what every tool's storage layer produces,
 * stores `createdAt` as an epoch number, while this folder's own `SnapshotBase`
 * declared `string | Date`. The folder now takes the stores' type and declares
 * none of its own, which the second test holds it to.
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
  it("is used by Chiptune Studio's snapshots dialog, and by no other tool yet", () => {
    const importers = sourceFiles().filter((file) =>
      /from\s+["'][^"']*components\/SnapshotsModal/.test(readFileSync(path.join(root, file), "utf8")),
    );

    // Not an assertion that the others should stay away: the day one of them
    // moves onto it, whoever moves it reads this file.
    expect(importers).toEqual([path.join("src", "tools", "chiptune", "views", "edit", "modals", "SongSnapshotsModal.tsx")]);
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
