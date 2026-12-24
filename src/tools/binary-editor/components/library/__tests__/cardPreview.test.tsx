/**
 * The three lines of hex a binary document's card shows: the address, eight
 * bytes, and the same bytes as text.
 */
import { render } from "@testing-library/react";
import { createSerializedDocument } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { LibraryCard } from "../LibraryCard";

/** The preview's lines, each as its three columns. */
function previewOf(bytes: Uint8Array, binaryData?: string) {
  const document = createSerializedDocument("kernal", {}, bytes);
  const { container } = render(<LibraryCard document={binaryData === undefined ? document : { ...document, binaryData }} />);
  return [...container.querySelectorAll(".font-mono > div")].map((line) => [...line.querySelectorAll("span")].map((column) => column.textContent));
}

describe("a binary document card's preview", () => {
  it("shows the first three lines of eight bytes: address, hex and text", () => {
    // "RetroStack!" and what follows it, 30 bytes: the card stops after 24.
    const bytes = new Uint8Array([...Buffer.from("RetroStack!"), 0x00, 0x1f, 0x20, 0x7e, 0x7f, 0xff, ...Array.from({ length: 13 }, (_, i) => 0x30 + i)]);

    expect(previewOf(bytes)).toEqual([
      ["0000", "52 65 74 72 6F 53 74 61", "RetroSta"],
      ["0008", "63 6B 21 00 1F 20 7E 7F", "ck!.. ~."],
      ["0010", "FF 30 31 32 33 34 35 36", ".0123456"],
    ]);
  });

  it("ends a short last line where the bytes end, without padding it out", () => {
    expect(previewOf(new Uint8Array([0x41, 0x42, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a]))).toEqual([
      ["0000", "41 42 43 44 45 46 47 48", "ABCDEFGH"],
      ["0008", "49 4A", "IJ"],
    ]);
  });

  it("shows no line for an empty document", () => {
    expect(previewOf(new Uint8Array(0))).toEqual([]);
  });

  it("says so where the stored data is not base64, and does not throw", () => {
    expect(previewOf(new Uint8Array(4), "not base64 !!")).toEqual([["0000", "-- Invalid data --", ""]]);
  });
});
