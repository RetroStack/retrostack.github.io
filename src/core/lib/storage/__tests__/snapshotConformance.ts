/**
 * What every tool's snapshot store does, as one suite each of them runs.
 *
 * The character, binary and chiptune editors each had a hand-written store
 * over the same database. Two agreed; the third had no limit on how many
 * snapshots an entity may have, renamed a missing snapshot without a word, and
 * read its index unguarded. This is the contract the three are held to.
 *
 * Not a test file itself: each tool's suite calls `describeSnapshotStorage`
 * with its own store.
 */
import type { ISnapshotStorageBase, SnapshotBase } from "@/core/lib/storage/snapshotInterfaces";
import { DEFAULT_MAX_SNAPSHOTS } from "@/core/lib/storage/snapshotUtils";
import { newId } from "@/core/lib/id";

export interface SnapshotStorageSubject<T extends SnapshotBase> {
  /** The store under test. */
  storage: ISnapshotStorageBase<T>;
  /** A snapshot of this entity as the tool makes one, with this name and age. */
  make: (entityId: string, name: string, createdAt: number) => T;
  /** The entity's noun in the capacity message: "character set". */
  entityNoun: string;
}

export function describeSnapshotStorage<T extends SnapshotBase>(title: string, subject: SnapshotStorageSubject<T>): void {
  const { storage, make, entityNoun } = subject;
  /** Each case works on an entity of its own, so none sees another's snapshots. */
  const entity = () => `entity-${newId()}`;
  const names = (snapshots: T[]) => snapshots.map((snapshot) => snapshot.name);

  describe(title, () => {
    it("keeps a snapshot and gives it back by its id", async () => {
      const snapshot = make(entity(), "Before the rewrite", 1_000);

      await storage.save(snapshot);

      expect(await storage.getById(snapshot.id)).toEqual(snapshot);
    });

    it("knows nothing of an id it was never given", async () => {
      expect(await storage.getById(`missing-${newId()}`)).toBeNull();
    });

    it("lists an entity's snapshots newest first, and no other entity's", async () => {
      const [mine, theirs] = [entity(), entity()];
      await storage.save(make(mine, "Oldest", 1_000));
      await storage.save(make(mine, "Newest", 3_000));
      await storage.save(make(mine, "Middle", 2_000));
      await storage.save(make(theirs, "Somebody else's", 9_000));

      expect(names(await storage.getForEntity(mine))).toEqual(["Newest", "Middle", "Oldest"]);
      expect(await storage.getCount(mine)).toBe(3);
    });

    it("has nothing for an entity with no snapshots", async () => {
      const nobody = entity();

      expect(await storage.getForEntity(nobody)).toEqual([]);
      expect(await storage.getCount(nobody)).toBe(0);
      expect(await storage.isAtCapacity(nobody)).toBe(false);
    });

    it(`holds ${DEFAULT_MAX_SNAPSHOTS} snapshots for an entity and refuses the next, saying what to do`, async () => {
      const full = entity();
      expect(storage.getMaxSnapshots()).toBe(DEFAULT_MAX_SNAPSHOTS);
      for (let i = 0; i < DEFAULT_MAX_SNAPSHOTS; i++) await storage.save(make(full, `Snapshot ${i}`, 1_000 + i));
      expect(await storage.isAtCapacity(full)).toBe(true);

      await expect(storage.save(make(full, "One too many", 99_000))).rejects.toThrow(
        `Maximum of ${DEFAULT_MAX_SNAPSHOTS} snapshots per ${entityNoun}. Delete an existing snapshot first.`,
      );

      expect(await storage.getCount(full)).toBe(DEFAULT_MAX_SNAPSHOTS);
      // Another entity is not held to this one's count.
      await expect(storage.save(make(entity(), "Elsewhere", 1_000))).resolves.toBeUndefined();
    });

    it("renames a snapshot and changes nothing else of it, even at the limit", async () => {
      const full = entity();
      const snapshots = Array.from({ length: DEFAULT_MAX_SNAPSHOTS }, (_, i) => make(full, `Snapshot ${i}`, 1_000 + i));
      for (const snapshot of snapshots) await storage.save(snapshot);

      await storage.rename(snapshots[0]!.id, "Renamed");

      expect(await storage.getById(snapshots[0]!.id)).toEqual({ ...snapshots[0]!, name: "Renamed" });
      expect(await storage.getCount(full)).toBe(DEFAULT_MAX_SNAPSHOTS);
    });

    it("says so when asked to rename a snapshot that is not there", async () => {
      await expect(storage.rename(`missing-${newId()}`, "Anything")).rejects.toThrow("Snapshot not found");
    });

    it("deletes one snapshot and leaves the rest", async () => {
      const mine = entity();
      const [kept, gone] = [make(mine, "Kept", 1_000), make(mine, "Gone", 2_000)];
      await storage.save(kept);
      await storage.save(gone);

      await storage.delete(gone.id);

      expect(await storage.getById(gone.id)).toBeNull();
      expect(names(await storage.getForEntity(mine))).toEqual(["Kept"]);
    });

    it("deletes all of an entity's snapshots, and only that entity's", async () => {
      const [mine, theirs] = [entity(), entity()];
      await storage.save(make(mine, "One", 1_000));
      await storage.save(make(mine, "Two", 2_000));
      await storage.save(make(theirs, "Theirs", 3_000));

      await storage.deleteAllForEntity(mine);

      expect(await storage.getForEntity(mine)).toEqual([]);
      expect(names(await storage.getForEntity(theirs))).toEqual(["Theirs"]);
      // And again, with nothing left to delete.
      await expect(storage.deleteAllForEntity(mine)).resolves.toBeUndefined();
    });
  });
}
