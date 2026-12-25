/*
 * The binary editor's snapshot store in a browser with no database, where it
 * keeps them in localStorage beside the documents: held to the contract every
 * tool's snapshot store is.
 */
import { describeSnapshotStorage } from "@/core/lib/storage/__tests__/snapshotConformance";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { createBinarySnapshot, indexedDBSnapshotStorage } from "../snapshots";

jest.mock("@/core/lib/storage/database", () => ({
  ...jest.requireActual("@/core/lib/storage/database"),
  openSharedDatabase: async () => ({ db: null, success: false, reason: "unavailable", error: "IndexedDB is not available" }),
}));

beforeAll(() => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterAll(() => jest.restoreAllMocks());

describeSnapshotStorage("the binary editor's snapshot store, in localStorage", {
  storage: indexedDBSnapshotStorage,
  make: (documentId, name, createdAt) => ({ ...createBinarySnapshot(documentId, name, ramp(16)), createdAt }),
  entityNoun: "document",
});
