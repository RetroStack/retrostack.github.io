/**
 * The binary editor's snapshot store, held to the contract every tool's is.
 */
import { describeSnapshotStorage } from "@/core/lib/storage/__tests__/snapshotConformance";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import {
  createBinarySnapshot,
  deleteAllSnapshotsForDocument,
  getSnapshotsForDocument,
  indexedDBSnapshotStorage,
  restoreBinarySnapshot,
  saveSnapshot,
} from "../snapshots";

describeSnapshotStorage("the binary editor's snapshot store", {
  storage: indexedDBSnapshotStorage,
  make: (documentId, name, createdAt) => ({ ...createBinarySnapshot(documentId, name, ramp(16)), createdAt }),
  entityNoun: "document",
});

describe("the binary editor's own names for it", () => {
  it("saves, lists and clears by document, through the functions and through the store", async () => {
    const documentId = `doc-${Math.random()}`;
    await saveSnapshot(createBinarySnapshot(documentId, "One", ramp(4)));
    await indexedDBSnapshotStorage.saveSnapshot(createBinarySnapshot(documentId, "Two", ramp(4)));

    expect(await getSnapshotsForDocument(documentId)).toHaveLength(2);
    expect(await indexedDBSnapshotStorage.getSnapshotCount(documentId)).toBe(2);
    expect(await indexedDBSnapshotStorage.isAtSnapshotCapacity(documentId)).toBe(false);

    await deleteAllSnapshotsForDocument(documentId);
    expect(await indexedDBSnapshotStorage.getSnapshotsForDocument(documentId)).toEqual([]);
  });

  it("records the size and checksum of what it holds, and gives the bytes back", () => {
    const snapshot = createBinarySnapshot("doc", "Kept", new TextEncoder().encode("123456789"));

    expect(snapshot).toMatchObject({ documentId: "doc", fileSize: 9, checksum: "cbf43926" });
    expect(restoreBinarySnapshot(snapshot)).toEqual(new TextEncoder().encode("123456789"));
  });
});
