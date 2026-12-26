import { exportAllFile } from "@/tools/character-editor/lib/export/exportAll";
import { createMockSerializedCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";

describe("exportAllFile", () => {
  it("writes the sets as stored, counted and dated, under a dated file name", () => {
    const sets = [createMockSerializedCharacterSet({ metadata: { id: "a", name: "A" } })];
    const { json, filename } = exportAllFile(sets, new Date("2026-10-05T12:00:00Z"));
    expect(filename).toBe("character-sets-export-2026-10-05.json");
    // Named for what it is, so the importer and a reader can tell it from any other JSON.
    expect(JSON.parse(json)).toEqual({ format: "retrostack-charsets", version: 1, exportedAt: "2026-10-05T12:00:00.000Z", count: 1, characterSets: sets });
  });
});
