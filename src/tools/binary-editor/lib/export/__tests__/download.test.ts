/**
 * Downloads of a document's bytes as they are: what the file is called and
 * what is in it.
 */
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { downloadDocument, downloadSelection } from "@/tools/binary-editor/lib/export/download";
import { createEmptyDocument, type BinaryDocument } from "@/tools/binary-editor/lib/types";

const bytesOf = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];
/** A document called `name`, read from a file called `fileName`, or from none. */
function documentOf(name: string, fileName: string, data: number[] = [0]): BinaryDocument {
  const doc = createEmptyDocument(name);
  return { ...doc, data: new Uint8Array(data), metadata: { ...doc.metadata, fileName } };
}

beforeEach(() => {
  downloads.length = 0;
});

describe("downloadDocument", () => {
  it("saves the document's bytes under its file name", async () => {
    downloadDocument(documentOf("Kernal", "kernal.901227-03.bin", [0xde, 0xad, 0xbe, 0xef]));

    expect(downloads.map((file) => file.name)).toEqual(["kernal.901227-03.bin"]);
    expect(await bytesOf(downloads[0].blob)).toEqual([0xde, 0xad, 0xbe, 0xef]);
  });

  it("falls back to the document's name when it was never a file", () => {
    downloadDocument(documentOf("Scratch", ""));

    expect(downloads.map((file) => file.name)).toEqual(["Scratch"]);
  });
});

describe("downloadSelection", () => {
  it("saves the bytes it is given under the name it is given", async () => {
    downloadSelection(new Uint8Array([1, 2, 3]), "vectors.bin");

    expect(downloads.map((file) => file.name)).toEqual(["vectors.bin"]);
    expect(await bytesOf(downloads[0].blob)).toEqual([1, 2, 3]);
  });

  it("calls the file selection.bin when no name is given", () => {
    downloadSelection(new Uint8Array([1]));

    expect(downloads.map((file) => file.name)).toEqual(["selection.bin"]);
  });
});
