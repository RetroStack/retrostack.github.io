/**
 * The character editor's snapshot store, held to the contract every tool's is.
 */
import { describeSnapshotStorage } from "@/core/lib/storage/__tests__/snapshotConformance";
import { createMockCharacters, createMockConfig } from "@/tools/character-editor/lib/__tests__/testUtils";
import { createSnapshot, indexedDBSnapshotStorage, restoreSnapshot } from "../snapshots";

const config = createMockConfig({ width: 8, height: 8 });

describeSnapshotStorage("the character editor's snapshot store", {
  storage: indexedDBSnapshotStorage,
  make: (characterSetId, name, createdAt) => ({ ...createSnapshot(characterSetId, name, createMockCharacters(2, 8, 8), config), createdAt }),
  entityNoun: "character set",
});

describe("the character editor's own names for it", () => {
  it("lists and clears by character set", async () => {
    const setId = `set-${Math.random()}`;
    await indexedDBSnapshotStorage.save(createSnapshot(setId, "One", createMockCharacters(1, 8, 8), config));

    expect(await indexedDBSnapshotStorage.getForCharacterSet(setId)).toHaveLength(1);
    await indexedDBSnapshotStorage.deleteAllForCharacterSet(setId);
    expect(await indexedDBSnapshotStorage.getForCharacterSet(setId)).toEqual([]);
  });

  it("gives back the characters a snapshot was made from", () => {
    const characters = createMockCharacters(3, 8, 8);

    expect(restoreSnapshot(createSnapshot("set", "Kept", characters, config))).toEqual(characters);
  });
});
