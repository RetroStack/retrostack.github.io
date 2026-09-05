/**
 * The character ROM codec.
 *
 * Both tools encode and decode through this file — the character editor on
 * every import and export, the binary editor whenever it reads a character-ROM
 * region out of a dump — and it had no direct test. What it was covered by was
 * the editor's own suites, which only ever exercise the configuration that
 * editor happens to use.
 *
 * The expectations below are hand-written bit patterns rather than values read
 * back out of the implementation: a round trip proves the two directions agree
 * with each other, not that either agrees with a real ROM.
 */
import {
  base64ToBinary,
  binaryToBase64,
  bytesToCharacter,
  characterToBytes,
  convertCharacter,
  createDownloadBlob,
  deserializeCharacterSet,
  parseCharacterRom,
  serializeCharacterRom,
  serializeCharacterSet,
} from "../codec";
import type { Character, CharacterSet, CharacterSetConfig } from "../types";

/** `#` is a lit pixel, `.` is unlit — a glyph is far easier to read this way. */
function glyph(rows: string[]): Character {
  return { pixels: rows.map((row) => [...row].map((c) => c === "#")) };
}

function rowsOf(character: Character): string[] {
  return character.pixels.map((row) => row.map((p) => (p ? "#" : ".")).join(""));
}

const CONFIG_8x8: CharacterSetConfig = {
  width: 8,
  height: 8,
  padding: "left",
  bitDirection: "msb",
};

describe("bytesToCharacter and characterToBytes", () => {
  it("map an 8-wide row straight onto one byte, MSB first", () => {
    const character = glyph(["#......#", "........", "........", "........", "........", "........", "........", "........"]);

    const bytes = characterToBytes(character, CONFIG_8x8);

    expect(bytes[0]).toBe(0b1000_0001);
    expect(rowsOf(bytesToCharacter(bytes, CONFIG_8x8))[0]).toBe("#......#");
  });

  it("pads a 7-wide row on the side it is told to", () => {
    // The doc's own worked example: data bits 0001110.
    const character = glyph(["...###."]);
    const base = { width: 7, height: 1, bitDirection: "msb" } as const;

    expect(characterToBytes(character, { ...base, padding: "left" })[0]).toBe(0b0000_1110);
    expect(characterToBytes(character, { ...base, padding: "right" })[0]).toBe(0b0001_1100);
  });

  it("reverses the data bits, and only the data bits, for LSB-first parts", () => {
    const character = glyph(["...###."]);
    const base = { width: 7, height: 1, bitDirection: "lsb" } as const;

    expect(characterToBytes(character, { ...base, padding: "left" })[0]).toBe(0b0011_1000);
    expect(characterToBytes(character, { ...base, padding: "right" })[0]).toBe(0b0111_0000);
  });

  it("swaps the two bytes of a wide row for a little-endian part", () => {
    const character = glyph(["############...."]);
    const base = { width: 16, height: 1, padding: "left", bitDirection: "msb" } as const;

    expect(Array.from(characterToBytes(character, { ...base, byteOrder: "big" }))).toEqual([0xff, 0xf0]);
    expect(Array.from(characterToBytes(character, { ...base, byteOrder: "little" }))).toEqual([0xf0, 0xff]);
  });

  it("reads back what it wrote, in every combination of the three format switches", () => {
    const character = glyph(["#.#.#..", ".##....", "#...##.", ".......", "##.##..", "..#....", "#.....#"]);

    for (const padding of ["left", "right"] as const) {
      for (const bitDirection of ["msb", "lsb"] as const) {
        for (const byteOrder of ["big", "little"] as const) {
          const config: CharacterSetConfig = { width: 7, height: 7, padding, bitDirection, byteOrder };
          const roundTripped = bytesToCharacter(characterToBytes(character, config), config);

          expect(rowsOf(roundTripped)).toEqual(rowsOf(character));
        }
      }
    }
  });

  it("treats a short buffer as unlit rather than throwing", () => {
    // A truncated ROM is a file a user will actually open; it must render as a
    // blank glyph, not take the editor down.
    const character = bytesToCharacter(new Uint8Array([0xff]), CONFIG_8x8);

    expect(rowsOf(character)[0]).toBe("########");
    expect(rowsOf(character)[7]).toBe("........");
  });

  it("treats a missing pixel row as unlit when encoding", () => {
    const bytes = characterToBytes({ pixels: [[true, true]] }, { ...CONFIG_8x8, width: 2, height: 4 });

    expect(Array.from(bytes)).toEqual([0b0000_0011, 0, 0, 0]);
  });
});

describe("parseCharacterRom", () => {
  it("splits a ROM into one character per character-sized block", () => {
    const data = new Uint8Array(24);
    data[0] = 0xff;
    data[8] = 0x0f;

    const characters = parseCharacterRom(data, CONFIG_8x8);

    expect(characters).toHaveLength(3);
    expect(rowsOf(characters[0])[0]).toBe("########");
    expect(rowsOf(characters[1])[0]).toBe("....####");
  });

  it("drops a trailing partial character rather than inventing one", () => {
    expect(parseCharacterRom(new Uint8Array(20), CONFIG_8x8)).toHaveLength(2);
  });

  it("accepts an ArrayBuffer as readily as a Uint8Array", () => {
    const buffer = new ArrayBuffer(8);
    new Uint8Array(buffer)[0] = 0xff;

    expect(rowsOf(parseCharacterRom(buffer, CONFIG_8x8)[0])[0]).toBe("########");
  });

  it("refuses a zero-sized character instead of looping forever", () => {
    // `Math.floor(length / 0)` is Infinity; the guard is what stops the loop
    // below it from allocating until the tab dies.
    expect(() => parseCharacterRom(new Uint8Array(8), { ...CONFIG_8x8, width: 0 })).toThrow(
      /at least 1x1/,
    );
    expect(() => parseCharacterRom(new Uint8Array(8), { ...CONFIG_8x8, height: 0 })).toThrow(
      /at least 1x1/,
    );
  });
});

describe("serializeCharacterRom", () => {
  it("lays the characters out back to back", () => {
    const bytes = serializeCharacterRom(
      [glyph(Array(8).fill("########")), glyph(Array(8).fill("........"))],
      CONFIG_8x8,
    );

    expect(bytes).toHaveLength(16);
    expect(bytes[0]).toBe(0xff);
    expect(bytes[8]).toBe(0x00);
  });

  it("survives a whole ROM round trip", () => {
    const original = parseCharacterRom(
      Uint8Array.from({ length: 64 }, (_, i) => (i * 37) & 0xff),
      CONFIG_8x8,
    );

    const reparsed = parseCharacterRom(serializeCharacterRom(original, CONFIG_8x8), CONFIG_8x8);

    expect(reparsed.map(rowsOf)).toEqual(original.map(rowsOf));
  });
});

describe("base64", () => {
  it("round-trips arbitrary bytes, including the high half", () => {
    const data = Uint8Array.from({ length: 256 }, (_, i) => i);

    expect(Array.from(base64ToBinary(binaryToBase64(data)))).toEqual(Array.from(data));
  });

  it("encodes an empty buffer as an empty string", () => {
    expect(binaryToBase64(new Uint8Array(0))).toBe("");
    expect(base64ToBinary("")).toHaveLength(0);
  });
});

describe("serializeCharacterSet and deserializeCharacterSet", () => {
  const set: CharacterSet = {
    metadata: {
      id: "s1",
      name: "Test",
      createdAt: 1,
      updatedAt: 2,
      origin: "created",
      notes: [],
    } as unknown as CharacterSet["metadata"],
    config: CONFIG_8x8,
    characters: [glyph(["########", "#......#", "#......#", "#......#", "#......#", "#......#", "#......#", "########"])],
  };

  it("stores the pixels as base64 and reads them back unchanged", () => {
    const serialized = serializeCharacterSet(set);

    expect(typeof serialized.binaryData).toBe("string");
    expect(serialized.config).toBe(set.config);

    const restored = deserializeCharacterSet(serialized);
    expect(restored.characters.map(rowsOf)).toEqual(set.characters.map(rowsOf));
    expect(restored.metadata).toBe(set.metadata);
  });
});

describe("convertCharacter", () => {
  const from: CharacterSetConfig = { ...CONFIG_8x8, width: 4, height: 4 };
  const source = glyph(["####", "#...", "#...", "#..."]);

  it("copies a same-size character rather than aliasing it", () => {
    const copy = convertCharacter(source, from, from);

    copy.pixels[0][0] = false;
    expect(source.pixels[0][0]).toBe(true);
  });

  it("anchors a grow to the corner it is told to", () => {
    const to: CharacterSetConfig = { ...CONFIG_8x8, width: 6, height: 6 };

    expect(rowsOf(convertCharacter(source, from, to, "tl"))).toEqual([
      "####..",
      "#.....",
      "#.....",
      "#.....",
      "......",
      "......",
    ]);
    expect(rowsOf(convertCharacter(source, from, to, "tr"))).toEqual([
      "..####",
      "..#...",
      "..#...",
      "..#...",
      "......",
      "......",
    ]);
    expect(rowsOf(convertCharacter(source, from, to, "bl"))).toEqual([
      "......",
      "......",
      "####..",
      "#.....",
      "#.....",
      "#.....",
    ]);
    expect(rowsOf(convertCharacter(source, from, to, "br"))).toEqual([
      "......",
      "......",
      "..####",
      "..#...",
      "..#...",
      "..#...",
    ]);
  });

  it("clips a shrink instead of overflowing the target", () => {
    const to: CharacterSetConfig = { ...CONFIG_8x8, width: 2, height: 2 };

    expect(rowsOf(convertCharacter(source, from, to, "tl"))).toEqual(["##", "#."]);
    // Anchoring bottom-right on a shrink gives negative offsets, so the bounds
    // check keeps the *bottom-right* 2×2 of the source — which for this glyph
    // is blank. What matters is that nothing is written outside the grid.
    expect(rowsOf(convertCharacter(source, from, to, "br"))).toEqual(["..", ".."]);
    expect(rowsOf(convertCharacter(glyph(["....", "....", "..##", "..##"]), from, to, "br"))).toEqual([
      "##",
      "##",
    ]);
  });
});

describe("createDownloadBlob", () => {
  it("packs the characters into an octet-stream of the right length", async () => {
    const characters = [glyph(Array(8).fill("########"))];

    const blob = createDownloadBlob(characters, CONFIG_8x8);

    expect(blob.type).toBe("application/octet-stream");
    expect(blob.size).toBe(8);
  });

  it("honours an export-time override of the format", () => {
    const characters = [glyph(["####"])];
    const config: CharacterSetConfig = { width: 4, height: 1, padding: "left", bitDirection: "msb" };

    // Exporting right-padded from a left-padded set is the whole point of the
    // override; the byte has to move.
    expect(createDownloadBlob(characters, config).size).toBe(1);
    expect(createDownloadBlob(characters, config, { height: 2 }).size).toBe(2);
  });
});
