/**
 * Character ROM Editor - Sharing Utilities Tests
 *
 * Tests for v2 compressed URL encoding/decoding.
 */

import {
  encodeCharacterSet,
  decodeCharacterSet,
  createShareUrl,
  extractFromUrl,
  getHashFromUrl,
  isUrlWithinRecommendedLength,
  isUrlWithinMaxLength,
  getUrlLengthStatus,
  MAX_RECOMMENDED_URL_LENGTH,
  MAX_URL_LENGTH,
  MAX_SHARE_CHARACTERS,
  SHARE_FAILURE_HINTS,
  shareLink,
} from "../sharing";
import {
  createMockCharacter,
  createMockCharacters,
  createMockConfig,
  noiseCharacters,
} from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { compressData, base64urlEncode, URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { deserializeCharacterSet } from "@/core/lib/rom/codec";
import { getBuiltInCharacterSetById, getBuiltInIds } from "@/tools/character-editor/lib/defaults";

// ============================================================================
// Encode/Decode Round-trip Tests
// ============================================================================

describe("encodeCharacterSet / decodeCharacterSet", () => {
  it("round-trips minimal character set", () => {
    const name = "Test";
    const description = "A test set";
    const characters = createMockCharacters(8, 8, 8, ["empty"]);
    const config = createMockConfig();

    const encoded = encodeCharacterSet(name, description, characters, config);
    const decoded = decodeCharacterSet(encoded);

    expect(decoded.name).toBe(name);
    expect(decoded.description).toBe(description);
    expect(decoded.config).toEqual(config);
    expect(decoded.characters).toHaveLength(8);
  });

  it("round-trips with empty description", () => {
    const name = "No Description";
    const description = "";
    const characters = createMockCharacters(4);
    const config = createMockConfig();

    const encoded = encodeCharacterSet(name, description, characters, config);
    const decoded = decodeCharacterSet(encoded);

    expect(decoded.name).toBe(name);
    expect(decoded.description).toBe("");
  });

  it("round-trips with special characters in name", () => {
    const name = "Test <>&\"'`!@#$%^*(){}[]";
    const description = "Special chars";
    const characters = createMockCharacters(4);
    const config = createMockConfig();

    const encoded = encodeCharacterSet(name, description, characters, config);
    const decoded = decodeCharacterSet(encoded);

    expect(decoded.name).toBe(name);
  });

  it("round-trips with unicode in name and description", () => {
    const name = "テスト 🎮 Ümlauts";
    const description = "日本語 emoji 🕹️ and special chars";
    const characters = createMockCharacters(4);
    const config = createMockConfig();

    const encoded = encodeCharacterSet(name, description, characters, config);
    const decoded = decodeCharacterSet(encoded);

    expect(decoded.name).toBe(name);
    expect(decoded.description).toBe(description);
  });

  it("round-trips every combination of the three flag bits", () => {
    // The flags byte carries padding (bit 0), bit direction (bit 1) and byte
    // order (bit 2). Enumerating all eight is what catches a bit being dropped
    // on either side, which is exactly what happened to byteOrder.
    const configurations: CharacterSetConfig[] = [];
    for (const padding of ["right", "left"] as const) {
      for (const bitDirection of ["msb", "lsb"] as const) {
        for (const byteOrder of ["big", "little"] as const) {
          configurations.push({ width: 8, height: 8, padding, bitDirection, byteOrder });
        }
      }
    }
    expect(configurations).toHaveLength(8);

    for (const config of configurations) {
      const characters = createMockCharacters(4, config.width, config.height);
      const encoded = encodeCharacterSet("Test", "Desc", characters, config);
      const decoded = decodeCharacterSet(encoded);

      expect(decoded.config).toEqual(config);
    }
  });

  it("preserves pixel data for a little-endian set wider than one byte", () => {
    // byteOrder only affects rows spanning more than one byte, so an 8x8 set
    // round-tripped fine and hid the bug. At width 16 the decoder's fallback to
    // "big" swapped the two bytes of every row.
    const config: CharacterSetConfig = {
      width: 16,
      height: 2,
      padding: "right",
      bitDirection: "msb",
      byteOrder: "little",
    };
    const characters = createMockCharacters(1, 16, 2);
    characters[0].pixels[0] = Array.from({ length: 16 }, (_, i) => i < 8);
    characters[0].pixels[1] = Array.from({ length: 16 }, (_, i) => i >= 8);

    const decoded = decodeCharacterSet(encodeCharacterSet("LE", "", characters, config));

    expect(decoded.config.byteOrder).toBe("little");
    expect(decoded.characters[0].pixels[0]).toEqual(characters[0].pixels[0]);
    expect(decoded.characters[0].pixels[1]).toEqual(characters[0].pixels[1]);
  });

  it("decodes a link minted before byteOrder was encoded as big-endian", () => {
    // Bit 2 unset must keep meaning "big", or every previously shared link
    // would decode differently than when it was created.
    const legacy: CharacterSetConfig = {
      width: 16,
      height: 2,
      padding: "right",
      bitDirection: "msb",
      byteOrder: "big",
    };
    const characters = createMockCharacters(1, 16, 2);

    const decoded = decodeCharacterSet(encodeCharacterSet("Legacy", "", characters, legacy));

    expect(decoded.config.byteOrder).toBe("big");
  });

  it("round-trips 256-character 8x8 set", () => {
    const characters = createMockCharacters(256, 8, 8, ["empty", "filled", "checkerboard"]);
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Large Set", "256 chars", characters, config);
    const decoded = decodeCharacterSet(encoded);

    expect(decoded.characters).toHaveLength(256);
    expect(decoded.name).toBe("Large Set");
  });

  it("round-trips non-standard dimensions", () => {
    const testCases = [
      { width: 6, height: 10 },
      { width: 12, height: 8 },
      { width: 16, height: 16 },
    ];

    for (const { width, height } of testCases) {
      const config = createMockConfig({ width, height });
      const characters = createMockCharacters(8, width, height, ["checkerboard"]);

      const encoded = encodeCharacterSet("Test", "Desc", characters, config);
      const decoded = decodeCharacterSet(encoded);

      expect(decoded.config.width).toBe(width);
      expect(decoded.config.height).toBe(height);
      expect(decoded.characters).toHaveLength(8);
    }
  });

  it("preserves character pixel data", () => {
    const characters = [
      createMockCharacter(8, 8, "empty"),
      createMockCharacter(8, 8, "filled"),
      createMockCharacter(8, 8, "checkerboard"),
      createMockCharacter(8, 8, "diagonal"),
    ];
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Patterns", "Test patterns", characters, config);
    const decoded = decodeCharacterSet(encoded);

    // Check empty character
    expect(decoded.characters[0].pixels.flat().every((p) => p === false)).toBe(true);

    // Check filled character
    expect(decoded.characters[1].pixels.flat().every((p) => p === true)).toBe(true);

    // Check checkerboard character
    const checkerboard = decoded.characters[2];
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        expect(checkerboard.pixels[row][col]).toBe((row + col) % 2 === 0);
      }
    }
  });
});

// ============================================================================
// v2 Format Tests
// ============================================================================

describe("how much a link may hold", () => {
  // The decompressed payload is capped at 4 MB. For a 1x1 set that is four
  // million characters, each an object with its own pixel rows, built in the
  // mount effect of the page the link opens: opening the link froze the tab.
  const config1x1 = createMockConfig({ width: 1, height: 1 });
  const link = (width: number, height: number, dataBytes: number) => {
    const payload = new Uint8Array(5 + dataBytes);
    payload[0] = width;
    payload[1] = height;
    // flags 0, empty name, empty description, then the character data.
    return "2:" + base64urlEncode(compressData(payload));
  };

  it("refuses a link with more characters than any set has, promptly and in words", () => {
    // Made first: compressing four megabytes is the test's work, not the decoder's.
    const crafted = link(1, 1, 4 * 1024 * 1024 - 5);
    const started = Date.now();

    expect(() => decodeCharacterSet(crafted)).toThrow(/holds 4,194,299 characters; a shared set can hold 65,536 at most/);

    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("refuses a link whose characters add up to more pixels than a set can have", () => {
    // 300 characters of 248x255: far under the count, and 2.4 MB of the 4 MB
    // a link may decompress to - but 19 million pixels.
    const bytes = 300 * 31 * 255;

    expect(() => decodeCharacterSet(link(248, 255, bytes))).toThrow(/18,972,000 pixels; a shared set can hold 16,777,216 at most/);
  });

  it("refuses a link whose characters add up to more rows than a set can have", () => {
    // 1 pixel wide and 255 tall: 16,000 characters is under the count, and
    // four million pixels is under that limit too - but every one of the four
    // million rows is an array of its own.
    const crafted = link(1, 255, 16_000 * 255);
    const started = Date.now();

    expect(() => decodeCharacterSet(crafted)).toThrow(/4,080,000 rows; a shared set can hold 262,144 at most/);

    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("opens a link that is exactly as large as allowed", () => {
    const decoded = decodeCharacterSet(link(1, 1, 65_536));

    expect(decoded.characters).toHaveLength(65_536);
  });

  it("does not mint a link it would refuse to open", () => {
    const tooMany = Array.from({ length: 65_537 }, () => createMockCharacter(1, 1));
    expect(() => encodeCharacterSet("Big", "", tooMany, config1x1)).toThrow(/holds 65,537 characters; a shared set can hold 65,536 at most/);

    const tall = Array.from({ length: 1100 }, () => createMockCharacter(1, 255));
    expect(() => encodeCharacterSet("Tall", "", tall, createMockConfig({ width: 1, height: 255 }))).toThrow(/280,500 rows; a shared set can hold 262,144 at most/);
  });

  it("round-trips every bundled set", () => {
    const sets = getBuiltInIds().map((id) => deserializeCharacterSet(getBuiltInCharacterSetById(id)!));
    expect(sets.length).toBeGreaterThan(0);
    for (const set of sets) {
      const encoded = encodeCharacterSet(set.metadata.name, set.metadata.description, set.characters, set.config);
      const decoded = decodeCharacterSet(encoded);
      expect([set.metadata.name, decoded.characters.length]).toEqual([set.metadata.name, set.characters.length]);
      expect(decoded.characters).toEqual(set.characters);
    }
  });
});

describe("v2 format", () => {
  it("encoded string starts with '2:' prefix", () => {
    const characters = createMockCharacters(4);
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Test", "Desc", characters, config);

    expect(encoded.startsWith("2:")).toBe(true);
  });

  it("produces URL-safe output (no +, /, or =)", () => {
    const characters = createMockCharacters(128, 8, 8, ["filled", "checkerboard"]);
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Test", "Desc", characters, config);

    // After the "2:" prefix, the rest should be base64url
    const payload = encoded.slice(2);
    expect(payload).not.toContain("+");
    expect(payload).not.toContain("/");
    expect(payload).not.toContain("=");
  });

  it("throws error for invalid format (missing prefix)", () => {
    const invalidEncoded = "someinvaliddata";

    // Said as a damaged link; what the decoder found is the error's cause.
    expect(() => decodeCharacterSet(invalidEncoded)).toThrow("This link is damaged or incomplete. Ask the sender for a new link.");
  });

  it("throws error for corrupted data", () => {
    const corrupted = "2:notvalidbase64!!!";

    expect(() => decodeCharacterSet(corrupted)).toThrow();
  });
});

// ============================================================================
// URL Length / Compression Tests
// ============================================================================

describe("URL length with compression", () => {
  it("produces shorter URLs than uncompressed for typical sets", () => {
    const characters = createMockCharacters(128, 8, 8, ["empty", "checkerboard"]);
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Test Set", "Description", characters, config);

    // 128 chars * 8 bytes = 1024 bytes uncompressed
    // Uncompressed base64 would be ~1365 chars + JSON overhead
    // Compressed should be much less
    expect(encoded.length).toBeLessThan(800);
  });

  it("achieves significant compression for sparse data", () => {
    // All empty characters compress very well
    const characters = createMockCharacters(256, 8, 8, ["empty"]);
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Empty Set", "All zeros", characters, config);

    // 256 chars * 8 bytes = 2048 bytes uncompressed
    // With compression, mostly zeros should be very small
    expect(encoded.length).toBeLessThan(200);
  });

  it("stays under 2000 chars for 128-char 8x8 set with mixed content", () => {
    const characters = createMockCharacters(128, 8, 8, ["empty", "filled", "checkerboard", "diagonal"]);
    const config = createMockConfig();

    const encoded = encodeCharacterSet("Mixed Set", "Various patterns", characters, config);
    const url = createShareUrl(encoded);

    expect(url.length).toBeLessThan(MAX_RECOMMENDED_URL_LENGTH);
  });
});

// ============================================================================
// URL Helper Tests
// ============================================================================

describe("createShareUrl", () => {
  it("creates URL with hash fragment", () => {
    const encoded = "2:someencodeddata";
    const url = createShareUrl(encoded);

    expect(url).toContain("#2:someencodeddata");
    expect(url).toContain("/tools/character-rom-editor/shared");
  });
});

describe("extractFromUrl", () => {
  it("extracts hash from URL", () => {
    const url = "https://example.com/path#2:encodeddata";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("2:encodeddata");
  });

  it("returns null for URL without hash", () => {
    const url = "https://example.com/path";
    const extracted = extractFromUrl(url);

    expect(extracted).toBeNull();
  });

  it("handles empty hash", () => {
    const url = "https://example.com/path#";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("");
  });
});

describe("getHashFromUrl", () => {
  it("returns null in non-browser environment", () => {
    // In Node.js test environment, window is undefined
    const hash = getHashFromUrl();
    expect(hash).toBeNull();
  });
});

// ============================================================================
// URL Length Status Tests
// ============================================================================

describe("isUrlWithinRecommendedLength", () => {
  it("returns true for short URLs", () => {
    const shortUrl = "https://example.com/short";
    expect(isUrlWithinRecommendedLength(shortUrl)).toBe(true);
  });

  it("returns true for URLs at the limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH);
    expect(isUrlWithinRecommendedLength(url)).toBe(true);
  });

  it("returns false for URLs over the limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 1);
    expect(isUrlWithinRecommendedLength(url)).toBe(false);
  });
});

describe("isUrlWithinMaxLength", () => {
  it("returns true for URLs at the limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH);
    expect(isUrlWithinMaxLength(url)).toBe(true);
  });

  it("returns false for URLs over the limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH + 1);
    expect(isUrlWithinMaxLength(url)).toBe(false);
  });
});

describe("getUrlLengthStatus", () => {
  it("returns 'ok' for short URLs", () => {
    const url = "x".repeat(100);
    expect(getUrlLengthStatus(url)).toBe("ok");
  });

  it("returns 'warning' for URLs between recommended and max", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 100);
    expect(getUrlLengthStatus(url)).toBe("warning");
  });

  it("returns 'error' for URLs over max length", () => {
    const url = "x".repeat(MAX_URL_LENGTH + 1);
    expect(getUrlLengthStatus(url)).toBe("error");
  });
});

// ============================================================================
// Shareability is measured on the real URL
// ============================================================================

describe("shareability from the encoded URL", () => {
  const config = createMockConfig({ width: 16, height: 16 });

  it("keeps a sparse 1024-character 16x16 set within the recommended length", () => {
    const url = createShareUrl(encodeCharacterSet("Sparse", "", createMockCharacters(1024, 16, 16), config));
    expect(getUrlLengthStatus(url)).toBe("ok");
  });

  it("reports a dense set from its actual length", () => {
    const url = createShareUrl(encodeCharacterSet("Noise", "", noiseCharacters(1024, 16, 16), config));
    expect(getUrlLengthStatus(url)).toBe("error");
  });
});

describe("hostile share payloads", () => {
  /** Build a v2 payload by hand: [width][height][flags][name\0][desc\0][data]. */
  function payloadWith(width: number, height: number, dataBytes: number[]): string {
    const bytes = new Uint8Array([width, height, 0, 0x78, 0, 0, ...dataBytes]);
    return "2:" + base64urlEncode(compressData(bytes));
  }

  it("rejects a payload whose width is zero instead of looping forever", () => {
    expect(() => decodeCharacterSet(payloadWith(0, 8, [1, 2, 3, 4, 5, 6, 7, 8]))).toThrow(/width|height|dimension/i);
  });

  it("rejects a payload whose height is zero instead of looping forever", () => {
    expect(() => decodeCharacterSet(payloadWith(8, 0, [1, 2, 3, 4, 5, 6, 7, 8]))).toThrow(/width|height|dimension/i);
  });

  it("rejects a payload too short to carry a header", () => {
    expect(() => decodeCharacterSet("2:" + base64urlEncode(compressData(new Uint8Array([8]))))).toThrow(/damaged or incomplete/);
  });

  it("refuses to encode dimensions the one-byte header cannot hold", () => {
    const config = createMockConfig({ width: 256, height: 8 });
    expect(() => encodeCharacterSet("Too wide", "", createMockCharacters(1, 256, 8), config)).toThrow(/width|height|dimension/i);
  });
});

/*
 * A link is refused for one of three reasons, and the dialog had one hint
 * for all of them: "reduce the number of characters", also for characters too
 * wide to share, which no number of characters changes.
 */
describe("why a set cannot be shared by link", () => {
  const config = createMockConfig({ width: 16, height: 16 });

  it("says a link too long as every share dialog says it, and that fewer characters would help", () => {
    const link = shareLink("Noise", "", noiseCharacters(1024, 16, 16), config);

    expect(link).toEqual({ url: null, error: URL_LENGTH_MESSAGES.error, reason: "too-long", status: "error" });
    expect(SHARE_FAILURE_HINTS["too-long"]).toMatch(/fewer characters/);
  });

  it("says characters too large as that, and does not advise fewer of them", () => {
    const link = shareLink("Wide", "", createMockCharacters(2, 8, 8), createMockConfig({ width: 300, height: 8 }));

    expect(link).toMatchObject({ url: null, reason: "dimensions", status: null });
    expect(link.error).toMatch(/Character dimensions must be between 1x1 and 255x255 pixels/);
    expect(SHARE_FAILURE_HINTS.dimensions).not.toMatch(/fewer|reduce/i);
  });

  it("says a set that holds too much as that, where fewer characters is the right advice", () => {
    const one = createMockCharacter(8, 8);
    const link = shareLink("Many", "", Array.from({ length: MAX_SHARE_CHARACTERS + 1 }, () => one), createMockConfig({ width: 8, height: 8 }));

    expect(link).toMatchObject({ url: null, reason: "too-large" });
    expect(link.error).toMatch(/a shared set can hold 65,536 at most/);
    expect(SHARE_FAILURE_HINTS["too-large"]).toMatch(/fewer characters/);
  });

  it("gives the status of a link it makes, for the dialog and the agent to grade", () => {
    expect(shareLink("Small", "", createMockCharacters(4, 8, 8), createMockConfig({ width: 8, height: 8 }))).toMatchObject({ error: null, reason: null, status: "ok" });
    expect(shareLink("Long", "", noiseCharacters(96, 16, 16), config)).toMatchObject({ error: null, reason: null, status: "warning" });
  });
});
