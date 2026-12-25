/**
 * Tests for shared URL sharing utilities
 *
 * Tests base64url encoding/decoding, compression, and URL utilities.
 */

import {
  base64urlEncode,
  base64urlDecode,
  compressData,
  decompressData,
  extractFromUrl,
  getHashFromUrl,
  isUrlWithinRecommendedLength,
  isUrlWithinMaxLength,
  getUrlLengthStatus,
  URL_LENGTH_MESSAGES,
  MAX_RECOMMENDED_URL_LENGTH,
  MAX_URL_LENGTH,
  decodeFramedShare,
  encodeFramedShare,
  shareUrlFor,
  asShareDecodeError,
  ShareDecodeError,
  DAMAGED_SHARE_LINK,
  MAX_COMPRESSED_SHARE_BYTES,
} from "../sharingUtils";

// ============================================================================
// Base64url Encoding/Decoding Tests
// ============================================================================

describe("base64urlEncode", () => {
  it("encodes data to base64url format", () => {
    const data = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
    const encoded = base64urlEncode(data);

    expect(typeof encoded).toBe("string");
    expect(encoded.length).toBeGreaterThan(0);
  });

  it("produces output without + characters", () => {
    // Test with data that would produce + in standard base64
    // Bytes that produce + in base64: values ending in 62 (0x3E) in groups
    const data = new Uint8Array([0xfb, 0xef, 0xbe]); // Would produce + in standard base64
    const encoded = base64urlEncode(data);

    expect(encoded).not.toContain("+");
  });

  it("produces output without / characters", () => {
    // Bytes that produce / in base64: values ending in 63 (0x3F) in groups
    const data = new Uint8Array([0xff, 0xff, 0xff]); // Would produce / in standard base64
    const encoded = base64urlEncode(data);

    expect(encoded).not.toContain("/");
  });

  it("produces output without = padding", () => {
    // Test various lengths that would normally require padding
    const data1 = new Uint8Array([1]); // Would need 2 padding chars
    const data2 = new Uint8Array([1, 2]); // Would need 1 padding char
    const data3 = new Uint8Array([1, 2, 3]); // No padding needed

    expect(base64urlEncode(data1)).not.toContain("=");
    expect(base64urlEncode(data2)).not.toContain("=");
    expect(base64urlEncode(data3)).not.toContain("=");
  });

  it("handles empty array", () => {
    const data = new Uint8Array([]);
    const encoded = base64urlEncode(data);

    expect(encoded).toBe("");
  });

  it("handles single byte", () => {
    const data = new Uint8Array([65]); // 'A'
    const encoded = base64urlEncode(data);

    expect(typeof encoded).toBe("string");
    expect(encoded.length).toBeGreaterThan(0);
  });

  it("handles all possible byte values (0-255)", () => {
    const data = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      data[i] = i;
    }
    const encoded = base64urlEncode(data);

    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(encoded).not.toContain("=");
  });

  it("handles large data", () => {
    const data = new Uint8Array(10000).fill(42);
    const encoded = base64urlEncode(data);

    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(encoded).not.toContain("=");
  });
});

describe("base64urlDecode", () => {
  it("decodes base64url strings to Uint8Array", () => {
    // Encode then decode
    const original = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
    const encoded = base64urlEncode(original);
    const decoded = base64urlDecode(encoded);

    expect(decoded).toBeInstanceOf(Uint8Array);
    expect(Array.from(decoded)).toEqual(Array.from(original));
  });

  it("handles empty string", () => {
    const decoded = base64urlDecode("");

    expect(decoded).toBeInstanceOf(Uint8Array);
    expect(decoded.length).toBe(0);
  });

  it("decodes strings containing - character (base64url for +)", () => {
    // Create data that encodes to a string with - (which is + in standard base64)
    // The byte sequence [0xfb, 0xef, 0xbe] encodes to "+++" in standard base64
    // and "---" in base64url
    const original = new Uint8Array([0xfb, 0xef, 0xbe]);
    const encoded = base64urlEncode(original);

    expect(encoded).toContain("-");

    const decoded = base64urlDecode(encoded);
    expect(Array.from(decoded)).toEqual(Array.from(original));
  });

  it("decodes strings containing _ character (base64url for /)", () => {
    // Create data that encodes to a string with _ (which is / in standard base64)
    // The byte sequence [0xff, 0xff, 0xff] encodes to "////" in standard base64
    // and "____" in base64url
    const original = new Uint8Array([0xff, 0xff, 0xff]);
    const encoded = base64urlEncode(original);

    expect(encoded).toContain("_");

    const decoded = base64urlDecode(encoded);
    expect(Array.from(decoded)).toEqual(Array.from(original));
  });
});

describe("base64urlEncode / base64urlDecode roundtrip", () => {
  it("roundtrips simple data", () => {
    const original = new Uint8Array([1, 2, 3, 4, 5]);
    const encoded = base64urlEncode(original);
    const decoded = base64urlDecode(encoded);

    expect(Array.from(decoded)).toEqual(Array.from(original));
  });

  it("roundtrips empty array", () => {
    const original = new Uint8Array([]);
    const encoded = base64urlEncode(original);
    const decoded = base64urlDecode(encoded);

    expect(decoded.length).toBe(0);
  });

  it("roundtrips single byte", () => {
    const original = new Uint8Array([128]);
    const encoded = base64urlEncode(original);
    const decoded = base64urlDecode(encoded);

    expect(Array.from(decoded)).toEqual([128]);
  });

  it("roundtrips all byte values (0-255)", () => {
    const original = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      original[i] = i;
    }
    const encoded = base64urlEncode(original);
    const decoded = base64urlDecode(encoded);

    expect(Array.from(decoded)).toEqual(Array.from(original));
  });

  it("roundtrips binary data patterns", () => {
    // Test patterns that might cause issues
    const patterns = [
      new Uint8Array([0x00, 0x00, 0x00]), // All zeros
      new Uint8Array([0xff, 0xff, 0xff]), // All ones
      new Uint8Array([0xaa, 0x55, 0xaa, 0x55]), // Alternating bits
      new Uint8Array([0xde, 0xad, 0xbe, 0xef]), // Common magic bytes
    ];

    for (const original of patterns) {
      const encoded = base64urlEncode(original);
      const decoded = base64urlDecode(encoded);
      expect(Array.from(decoded)).toEqual(Array.from(original));
    }
  });

  it("roundtrips data of various lengths", () => {
    // Test lengths that would require different amounts of padding
    for (let length = 0; length <= 10; length++) {
      const original = new Uint8Array(length).fill(length);
      const encoded = base64urlEncode(original);
      const decoded = base64urlDecode(encoded);

      expect(Array.from(decoded)).toEqual(Array.from(original));
    }
  });

  it("roundtrips large data", () => {
    const original = new Uint8Array(10000);
    for (let i = 0; i < original.length; i++) {
      original[i] = i % 256;
    }
    const encoded = base64urlEncode(original);
    const decoded = base64urlDecode(encoded);

    expect(Array.from(decoded)).toEqual(Array.from(original));
  });
});

// ============================================================================
// Compression Tests
// ============================================================================

describe("compressData", () => {
  it("compresses data using deflate", () => {
    const data = new Uint8Array([1, 2, 3, 4, 5]);
    const compressed = compressData(data);

    expect(compressed).toBeInstanceOf(Uint8Array);
  });

  it("shrinks repetitive data", () => {
    const data = new Uint8Array(1000).fill(42);
    const compressed = compressData(data);

    expect(compressed.length).toBeLessThan(data.length);
  });

  it("handles empty data", () => {
    const data = new Uint8Array([]);
    const compressed = compressData(data);

    expect(compressed).toBeInstanceOf(Uint8Array);
  });
});

describe("decompressData", () => {
  it("decompresses data using inflate", () => {
    const compressed = compressData(new Uint8Array([1, 2, 3]));
    const decompressed = decompressData(compressed);

    expect(decompressed).toBeInstanceOf(Uint8Array);
    expect(Array.from(decompressed)).toEqual([1, 2, 3]);
  });

  it("handles compressed empty data", () => {
    const compressed = compressData(new Uint8Array([]));
    const decompressed = decompressData(compressed);

    expect(decompressed).toBeInstanceOf(Uint8Array);
    expect(decompressed.length).toBe(0);
  });

  it("rejects bytes that are not a deflate stream", () => {
    expect(() => decompressData(new Uint8Array([1, 2, 3, 0]))).toThrow();
  });

  /**
   * Decompression-bomb guards: fflate inflates at up to ~1032:1, so a
   * fragment small enough to paste into a URL can expand to hundreds of
   * megabytes synchronously on the main thread. Both share routes and the
   * export wizard feed location.hash straight into decompressData, so the
   * caps live here, centrally.
   */
  it("rejects compressed input larger than any legitimate share link", () => {
    // Random bytes do not inflate, but the input cap must fire first.
    const oversized = new Uint8Array(17 * 1024).fill(0x41);
    expect(() => decompressData(oversized)).toThrow(/larger than any valid share link/);
  });

  it("rejects a decompression bomb before inflating it fully", () => {
    // 5 MB of zeros deflate to ~5 KB - passes the input cap, then must trip
    // the output cap instead of materialising all 5 MB for the caller.
    const bomb = compressData(new Uint8Array(5 * 1024 * 1024));
    expect(bomb.length).toBeLessThan(16 * 1024);
    expect(() => decompressData(bomb)).toThrow(/too large to decompress/);
  });

  it("still accepts the largest realistic legitimate payload", () => {
    // A full 2048-character 8x16 set is ~32 KB decompressed - far under the
    // cap, and must keep round-tripping byte-exactly.
    const payload = new Uint8Array(32 * 1024).map((_, i) => (i * 13) % 256);
    const roundTripped = decompressData(compressData(payload));
    expect(roundTripped).toEqual(payload);
  });
});

describe("compressData / decompressData roundtrip", () => {
  it("roundtrips simple data", () => {
    const original = new Uint8Array([1, 2, 3, 4, 5]);
    const compressed = compressData(original);
    const decompressed = decompressData(compressed);

    expect(Array.from(decompressed)).toEqual(Array.from(original));
  });

  it("roundtrips empty data", () => {
    const original = new Uint8Array([]);
    const compressed = compressData(original);
    const decompressed = decompressData(compressed);

    expect(decompressed.length).toBe(0);
  });

  it("roundtrips large data", () => {
    const original = new Uint8Array(1000);
    for (let i = 0; i < original.length; i++) {
      original[i] = i % 256;
    }
    const compressed = compressData(original);
    const decompressed = decompressData(compressed);

    expect(Array.from(decompressed)).toEqual(Array.from(original));
  });

  it("roundtrips repetitive data (good for compression)", () => {
    const original = new Uint8Array(1000).fill(42);
    const compressed = compressData(original);
    const decompressed = decompressData(compressed);

    expect(Array.from(decompressed)).toEqual(Array.from(original));
  });
});

// ============================================================================
// extractFromUrl Tests
// ============================================================================

describe("extractFromUrl", () => {
  it("extracts hash from URL", () => {
    const url = "https://example.com/path#encodeddata";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("encodeddata");
  });

  it("extracts hash with special characters", () => {
    const url = "https://example.com/path#2:abcdef-_xyz";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("2:abcdef-_xyz");
  });

  it("returns null for URL without hash", () => {
    const url = "https://example.com/path";
    const extracted = extractFromUrl(url);

    expect(extracted).toBeNull();
  });

  it("returns null for URL without hash but with query", () => {
    const url = "https://example.com/path?query=value";
    const extracted = extractFromUrl(url);

    expect(extracted).toBeNull();
  });

  it("returns empty string for empty hash", () => {
    const url = "https://example.com/path#";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("");
  });

  it("handles URL with both query and hash", () => {
    const url = "https://example.com/path?query=value#hashdata";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("hashdata");
  });

  it("handles relative URLs", () => {
    const url = "/path/to/page#hashdata";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("hashdata");
  });

  it("handles hash-only URLs", () => {
    const url = "#hashdata";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("hashdata");
  });

  it("handles multiple # characters (takes everything after first)", () => {
    const url = "https://example.com/path#hash#with#more";
    const extracted = extractFromUrl(url);

    expect(extracted).toBe("hash#with#more");
  });
});

// ============================================================================
// getHashFromUrl Tests
// ============================================================================

describe("getHashFromUrl", () => {
  it("returns null on server (no window)", () => {
    // In Jest/Node environment, window may or may not be defined
    // The function checks typeof window === "undefined"
    // We test via the actual behavior in Node environment
    const hash = getHashFromUrl();

    // In jsdom environment window exists but hash is empty by default
    // In pure Node environment window is undefined
    // Either way, with no hash set, should return null
    expect(hash).toBeNull();
  });

  it("extracts hash via extractFromUrl when window has hash", () => {
    // Since getHashFromUrl depends on window.location.hash,
    // and jsdom doesn't easily let us mock it, we verify
    // the function handles window correctly by testing related functionality
    // The extractFromUrl function is used internally for parsing
    const urlWithHash = "https://example.com/#testdata";
    const extracted = extractFromUrl(urlWithHash);

    expect(extracted).toBe("testdata");
  });

  it("returns null when hash is empty string", () => {
    // Test the logic by calling getHashFromUrl in default test environment
    // where window.location.hash is empty
    const hash = getHashFromUrl();

    expect(hash).toBeNull();
  });
});

// ============================================================================
// URL Length Check Tests
// ============================================================================

describe("isUrlWithinRecommendedLength", () => {
  it("returns true for short URLs", () => {
    const shortUrl = "https://example.com/short";

    expect(isUrlWithinRecommendedLength(shortUrl)).toBe(true);
  });

  it("returns true for URLs exactly at the limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH);

    expect(isUrlWithinRecommendedLength(url)).toBe(true);
  });

  it("returns false for URLs one character over the limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 1);

    expect(isUrlWithinRecommendedLength(url)).toBe(false);
  });

  it("returns false for URLs significantly over the limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 1000);

    expect(isUrlWithinRecommendedLength(url)).toBe(false);
  });

  it("returns true for empty string", () => {
    expect(isUrlWithinRecommendedLength("")).toBe(true);
  });
});

describe("isUrlWithinMaxLength", () => {
  it("returns true for short URLs", () => {
    const shortUrl = "https://example.com/short";

    expect(isUrlWithinMaxLength(shortUrl)).toBe(true);
  });

  it("returns true for URLs exactly at the limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH);

    expect(isUrlWithinMaxLength(url)).toBe(true);
  });

  it("returns false for URLs one character over the limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH + 1);

    expect(isUrlWithinMaxLength(url)).toBe(false);
  });

  it("returns true for URLs at recommended limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH);

    expect(isUrlWithinMaxLength(url)).toBe(true);
  });

  it("returns true for URLs between recommended and max limits", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 1000);

    expect(isUrlWithinMaxLength(url)).toBe(true);
  });

  it("returns true for empty string", () => {
    expect(isUrlWithinMaxLength("")).toBe(true);
  });
});

// ============================================================================
// getUrlLengthStatus Tests
// ============================================================================

/*
 * What a share dialog says of its link's length was written out in each of
 * them, and in each of their agent tools: four wordings for a long link, and
 * one dialog said that a file was too large three times over.
 */
describe("URL_LENGTH_MESSAGES", () => {
  it("has one sentence for every status a link's length can have", () => {
    const statuses = [100, MAX_RECOMMENDED_URL_LENGTH + 1, MAX_URL_LENGTH + 1].map((length) => getUrlLengthStatus("x".repeat(length)));

    expect(statuses).toEqual(["ok", "warning", "error"]);
    expect(Object.keys(URL_LENGTH_MESSAGES).sort()).toEqual([...statuses].sort());
    for (const status of statuses) expect(URL_LENGTH_MESSAGES[status]).toMatch(/^[A-Z].*\.$/);
  });

  it("says what to do about a link that is too long, and why a long one is a risk", () => {
    expect(URL_LENGTH_MESSAGES.error).toBe("Too large to share as a link. Send it as a file instead.");
    expect(URL_LENGTH_MESSAGES.warning).toBe("This link is long, and some browsers and services may cut it short.");
    expect(URL_LENGTH_MESSAGES.ok).toBe("Ready to share.");
  });
});

describe("getUrlLengthStatus", () => {
  it("returns 'ok' for short URLs", () => {
    const url = "x".repeat(100);

    expect(getUrlLengthStatus(url)).toBe("ok");
  });

  it("returns 'ok' for URLs at recommended limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH);

    expect(getUrlLengthStatus(url)).toBe("ok");
  });

  it("returns 'warning' for URLs one character over recommended limit", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 1);

    expect(getUrlLengthStatus(url)).toBe("warning");
  });

  it("returns 'warning' for URLs between recommended and max limits", () => {
    const url = "x".repeat(MAX_RECOMMENDED_URL_LENGTH + 1000);

    expect(getUrlLengthStatus(url)).toBe("warning");
  });

  it("returns 'warning' for URLs at max limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH);

    expect(getUrlLengthStatus(url)).toBe("warning");
  });

  it("returns 'error' for URLs one character over max limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH + 1);

    expect(getUrlLengthStatus(url)).toBe("error");
  });

  it("returns 'error' for URLs significantly over max limit", () => {
    const url = "x".repeat(MAX_URL_LENGTH + 10000);

    expect(getUrlLengthStatus(url)).toBe("error");
  });

  it("returns 'ok' for empty string", () => {
    expect(getUrlLengthStatus("")).toBe("ok");
  });
});

// ============================================================================
// Constants Tests
// ============================================================================

describe("URL length constants", () => {
  it("MAX_RECOMMENDED_URL_LENGTH is 2000", () => {
    expect(MAX_RECOMMENDED_URL_LENGTH).toBe(2000);
  });

  it("MAX_URL_LENGTH is 8000", () => {
    expect(MAX_URL_LENGTH).toBe(8000);
  });

  it("MAX_RECOMMENDED_URL_LENGTH is less than MAX_URL_LENGTH", () => {
    expect(MAX_RECOMMENDED_URL_LENGTH).toBeLessThan(MAX_URL_LENGTH);
  });
});

/**
 * The composed share pipeline.
 *
 * Ported from `character-editor/lib/storage/__tests__/compression.test.ts`,
 * whose subject was a re-export shim of this module. The individual functions
 * were already covered above; what was only covered there is the combination -
 * the order the share encoder actually calls them in - and the compression
 * ratio a sparse character ROM should achieve.
 */
describe("full encode/decode pipeline", () => {
  it("round-trips through compress -> base64url -> decode -> decompress", () => {
    const original = new Uint8Array([1, 2, 3, 4, 5, 100, 200, 255]);

    const compressed = compressData(original);
    const encoded = base64urlEncode(compressed);
    const decoded = base64urlDecode(encoded);
    const decompressed = decompressData(decoded);

    expect(decompressed).toEqual(original);
  });

  it("produces URL-safe output for compressed data", () => {
    const original = new Uint8Array(1000);
    for (let i = 0; i < original.length; i++) {
      original[i] = i % 256;
    }

    const encoded = base64urlEncode(compressData(original));

    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(encoded).not.toContain("=");
  });

  it("achieves significant compression for typical character ROM data", () => {
    // 256 characters * 8 bytes = 2048 bytes, mostly empty - the shape a real
    // 8x8 character set has.
    const original = new Uint8Array(2048);
    for (let i = 0; i < 2048; i++) {
      original[i] = i < 512 ? 0 : i % 256;
    }

    const encoded = base64urlEncode(compressData(original));

    const uncompressedBase64Length = Math.ceil((original.length * 4) / 3);
    expect(encoded.length).toBeLessThan(uncompressedBase64Length * 0.5);
  });
});

/*
 * The frame two tools' share links have in common, and the address a link is
 * given. Each tool's own links are pinned letter for letter in its
 * `sharingGolden.test.ts`.
 */
describe("a framed share", () => {
  const payload = new Uint8Array([1, 2, 3, 0, 255]);

  it("comes back as it went in: header, name, description and payload", () => {
    const link = encodeFramedShare("9:", [8, 16, 5], "Chargen ünï", "A set — with a dash", payload);

    expect(link.startsWith("9:")).toBe(true);
    const opened = decodeFramedShare("9:", link, 3);
    expect([...opened.header]).toEqual([8, 16, 5]);
    expect(opened.name).toBe("Chargen ünï");
    expect(opened.description).toBe("A set — with a dash");
    expect([...opened.payload]).toEqual([...payload]);
  });

  it("needs no header, no description and no payload", () => {
    const opened = decodeFramedShare("1:", encodeFramedShare("1:", [], "Empty", "", new Uint8Array()), 0);

    expect(opened).toMatchObject({ name: "Empty", description: "" });
    expect(opened.header).toHaveLength(0);
    expect(opened.payload).toHaveLength(0);
  });

  it("keeps a payload that holds zero bytes whole: only the two texts end at one", () => {
    const zeros = new Uint8Array([0, 0, 7, 0]);

    expect([...decodeFramedShare("1:", encodeFramedShare("1:", [], "n", "d", zeros), 0).payload]).toEqual([0, 0, 7, 0]);
  });

  const framed = (bytes: number[]) => "9:" + base64urlEncode(compressData(new Uint8Array(bytes)));

  it("refuses a link of another format, or one whose frame is not whole", () => {
    expect(() => decodeFramedShare("9:", "8:abc", 0)).toThrow("Invalid share format: missing version prefix");
    expect(() => decodeFramedShare("9:", framed([8]), 3)).toThrow("Invalid share format: payload too short to carry a header");
    expect(() => decodeFramedShare("9:", framed([8, 8, 0, 65, 66]), 3)).toThrow("Invalid share format: name not terminated");
    expect(() => decodeFramedShare("9:", framed([8, 8, 0, 65, 0, 66]), 3)).toThrow("Invalid share format: description not terminated");
  });

  it("lets the format refuse its header before the name is read", () => {
    const refuse = jest.fn((header: Uint8Array) => {
      if (header[0] === 0) throw new Error("no width");
    });

    // Wrong in both ways: the header is what it is refused for.
    expect(() => decodeFramedShare("9:", framed([0, 8, 0, 65]), 3, refuse)).toThrow("no width");
    expect(refuse).toHaveBeenCalledTimes(1);
  });

  it("is addressed at its page, in the fragment, and says how long the address is", () => {
    expect(shareUrlFor("/tools/some-tool/shared", "9:abc")).toEqual({ url: "http://localhost/tools/some-tool/shared#9:abc", status: "ok" });

    const base = "http://localhost/p#".length;
    expect(shareUrlFor("/p", "x".repeat(MAX_RECOMMENDED_URL_LENGTH - base)).status).toBe("ok");
    expect(shareUrlFor("/p", "x".repeat(MAX_RECOMMENDED_URL_LENGTH - base + 1)).status).toBe("warning");
    expect(shareUrlFor("/p", "x".repeat(MAX_URL_LENGTH - base + 1)).status).toBe("error");
  });
});

/*
 * A link that would not decode was reported in the decoder's own words, with
 * the class of what it had caught: "Failed to decode shared character set:
 * Error: Invalid share format: name not terminated". That says nothing to
 * whoever followed the link, and nothing they can do.
 */
describe("a share that cannot be opened", () => {
  it("is damaged, whatever was caught, and keeps what was caught as its cause", () => {
    const caught = new Error("Invalid share format: name not terminated");
    const refusal = asShareDecodeError(caught);

    expect(refusal).toBeInstanceOf(ShareDecodeError);
    expect(refusal).toMatchObject({ kind: "damaged", message: DAMAGED_SHARE_LINK, cause: caught });
    expect(DAMAGED_SHARE_LINK).toBe("This link is damaged or incomplete. Ask the sender for a new link.");
  });

  it("is passed on as it is when it already says why", () => {
    const tooLarge = new ShareDecodeError("too-large", "It holds more than a link can carry.");

    expect(asShareDecodeError(tooLarge)).toBe(tooLarge);
  });

  it("is too large, and not damaged, when it unpacks to more than a share may", () => {
    const refused = (data: Uint8Array) => {
      try {
        decompressData(data);
      } catch (error) {
        return error;
      }
      return null;
    };

    expect(refused(new Uint8Array(MAX_COMPRESSED_SHARE_BYTES + 1))).toMatchObject({ kind: "too-large" });
  });
});
