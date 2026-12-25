/*
 * The file Export All writes. It says what it is: the character editor's
 * export of the same name has only a version number, which is why nothing can
 * tell the two apart or read either back.
 */
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { exportAllFile } from "../exportAll";

describe("exportAllFile", () => {
  const AT = new Date("2026-12-25T10:30:00.000Z");

  it("holds the documents as they are stored, counted and dated, under a format of its own", () => {
    const documents = [createSerializedDocument("Kernal"), createSerializedDocument("Basic")];

    const file = JSON.parse(exportAllFile(documents, AT).json);

    expect(file).toEqual({ format: "retrostack-binary-documents", version: 1, exportedAt: "2026-12-25T10:30:00.000Z", count: 2, documents });
    expect(file.documents[0].binaryData).toBe(documents[0]!.binaryData);
  });

  it("names the file by the day it was made", () => {
    expect(exportAllFile([], AT).filename).toBe("binary-documents-export-2026-12-25.json");
  });
});
