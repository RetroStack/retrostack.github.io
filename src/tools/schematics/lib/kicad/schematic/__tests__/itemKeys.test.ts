/** @jest-environment node */
import { parsePinKey, pinKey } from "@/tools/schematics/lib/kicad/schematic/itemKeys";

describe("parsePinKey", () => {
  it("reads back the symbol and pin number of a pin key, pin numbers with slashes included", () => {
    expect(parsePinKey(pinKey("0b3d806a-e3fa-41b5", "6"))).toEqual({ symbol: "0b3d806a-e3fa-41b5", pin: "6" });
    expect(parsePinKey(pinKey("u1", "A/B"))).toEqual({ symbol: "u1", pin: "A/B" });
  });

  it("reads nothing from the keys of other items", () => {
    expect(parsePinKey("w:4f2a")).toBeUndefined();
    expect(parsePinKey("sp:4f2a/3")).toBeUndefined();
  });
});
