/**
 * Share links that exist. A link is made once and opened for years, so the
 * bytes of one made today, the set one made earlier opens as, and what is
 * said of one that is broken are pinned here as they are, letter for letter.
 */
import { ShareDecodeError, base64urlEncode, compressData } from "@/core/lib/storage/sharingUtils";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { createShareUrl, decodeCharacterSet, encodeCharacterSet, shareLink } from "../sharing";

const glyph = (width: number, height: number, seed: number): Character => ({
  pixels: Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => (x * 3 + y * 5 + seed) % 4 === 0)),
});

const PLAIN: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };
const WIDE: CharacterSetConfig = { width: 16, height: 16, padding: "left", bitDirection: "lsb", byteOrder: "little" };

const LINKS = [
  { link: "2:4-BgcM5ILEpPzWNg6HBREgRhKNUBAA", name: "Chargen", description: "", characters: [glyph(8, 8, 0), glyph(8, 8, 1)], config: PLAIN },
  { link: "2:ExBgD89MSVU4vCfv8HoGQ7PD0w3NdBRyMktKclIZXFw6OgQFlZRw0QA", name: "Wide ünï", description: "16×16, little", characters: [glyph(16, 16, 2)], config: WIDE },
];

/** A link whose bytes are these, to open ones no encoder would make. */
const crafted = (bytes: number[]) => "2:" + base64urlEncode(compressData(new Uint8Array(bytes)));
const refusal = (link: string) => {
  try {
    decodeCharacterSet(link);
  } catch (error) {
    return (error as Error).message;
  }
  return "(opened)";
};

describe("a character set's share link", () => {
  it.each(LINKS)("is made with the same bytes as before: $name", ({ link, name, description, characters, config }) => {
    expect(encodeCharacterSet(name, description, characters, config)).toBe(link);
  });

  it.each(LINKS)("opens as the set it was made from: $name", ({ link, name, description, characters, config }) => {
    // A link made without a byte order opens with the documented default.
    expect(decodeCharacterSet(link)).toEqual({ name, description, characters, config: { byteOrder: "big", ...config } });
  });

  it("sits after the shared page's address, in the fragment", () => {
    expect(createShareUrl("2:abc")).toBe("http://localhost/tools/character-rom-editor/shared#2:abc");
    expect(shareLink("Chargen", "", [glyph(8, 8, 0)], PLAIN)).toEqual({
      url: "http://localhost/tools/character-rom-editor/shared#2:4-BgcM5ILEpPzWNg6HBREgRhAA",
      error: null,
      reason: null,
      status: "ok",
    });
  });

  it("says a link that does not decode is damaged, whatever in it is wrong", () => {
    // Each was "Failed to decode shared character set: Error: Invalid share format: …", the decoder's words and an exception's class.
    for (const broken of ["nope", "2:!!!", crafted([8]), crafted([8, 8, 0, 65, 66]), crafted([8, 8, 0, 65, 0, 66])]) {
      expect([broken, refusal(broken)]).toEqual([broken, "This link is damaged or incomplete. Ask the sender for a new link."]);
    }
  });

  it("says why a set it can read cannot be opened, its size checked before its name is read", () => {
    // A link wrong in both ways is refused for its size.
    expect(refusal(crafted([0, 8, 0, 65]))).toBe("This shared character set cannot be opened. Character dimensions must be between 1x1 and 255x255 pixels (got 0x8).");
  });

  it("tells a damaged link from one that holds too much, by kind", () => {
    const kindOf = (link: string) => {
      try {
        decodeCharacterSet(link);
      } catch (error) {
        return error instanceof ShareDecodeError ? error.kind : "(another error)";
      }
      return "(opened)";
    };

    expect(kindOf("nope")).toBe("damaged");
    expect(kindOf(crafted([0, 8, 0, 65]))).toBe("dimensions");
    // 1x1 characters, one byte each: more of them than a shared set may hold.
    expect(kindOf(crafted([1, 1, 0, 65, 0, 0, ...new Array(70_000).fill(0)]))).toBe("too-large");
  });

  it("keeps what it caught as the refusal's cause, with its stack", () => {
    let thrown: unknown;
    try {
      decodeCharacterSet("nope");
    } catch (error) {
      thrown = error;
    }

    const cause = (thrown as Error).cause;
    expect(cause).toBeInstanceOf(Error);
    expect((cause as Error).message).toBe("Invalid share format: missing version prefix");
  });
});
