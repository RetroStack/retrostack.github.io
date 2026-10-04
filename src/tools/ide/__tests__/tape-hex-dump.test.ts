import { hexDumpRows, hexDumpText } from "@/tools/ide/lib/tape-converter/hex-dump";

describe("the tape converter's hex dump", () => {
  const data = new Uint8Array([0x48, 0x49, 0x00, 0x7f, ...Array.from({ length: 14 }, (_, index) => 0x41 + index)]);

  it("lists sixteen bytes a row, with the offset and the printable characters", () => {
    expect(hexDumpText(data).split("\n")).toEqual([
      "00000000  48 49 00 7F 41 42 43 44  45 46 47 48 49 4A 4B 4C    HI..ABCDEFGHIJKL",
      "00000010  4D 4E                                               MN",
    ]);
  });

  it("pads the last row, as the tab lays it out", () => {
    const [last] = hexDumpRows(data, 1, 2);
    expect(last).toEqual({ offset: 16, hex: ["4D", "4E", ...Array(14).fill("  ")], ascii: `MN${" ".repeat(14)}` });
  });
});
