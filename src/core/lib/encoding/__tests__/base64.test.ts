/**
 * The one base64 module: the same text the nine copies produced, for input
 * of any size, with two answers to bad input.
 */
import {
  base64ToBytes,
  base64ToUtf8,
  base64UrlToBytes,
  bytesToBase64,
  bytesToBase64Url,
  bytesToDataUrl,
  tryBase64ToBytes,
  utf8ToBase64,
} from "../base64";

/** Every byte value, over and over, so that both URL-unsafe characters turn up. */
const pattern = (length: number) => Uint8Array.from({ length }, (_, i) => (i * 7 + 3) & 0xff);

describe("bytesToBase64 and base64ToBytes", () => {
  it.each([
    [[], ""],
    [[0x4d], "TQ=="],
    [[0x4d, 0x61], "TWE="],
    [[0x4d, 0x61, 0x6e], "TWFu"],
    [[0xfb, 0xff, 0xfe], "+//+"],
  ])("encodes %j as %s, and decodes it back", (bytes, text) => {
    expect(bytesToBase64(Uint8Array.from(bytes))).toBe(text);
    expect(Array.from(base64ToBytes(text))).toEqual(bytes);
  });

  it("agrees with Node's own encoder on a megabyte, which one fromCharCode call cannot take", () => {
    // Past the chunk size and past 64 KB several times over, and not a multiple of either.
    const bytes = pattern(1024 * 1024 + 7);

    const text = bytesToBase64(bytes);

    expect(text).toBe(Buffer.from(bytes).toString("base64"));
    expect(base64ToBytes(text)).toEqual(bytes);
  });

  it("encodes a view of a larger buffer as the view, not as the buffer", () => {
    const whole = pattern(64);
    const view = whole.subarray(10, 20);

    expect(bytesToBase64(view)).toBe(Buffer.from(view).toString("base64"));
  });

  it("throws on text that is not base64", () => {
    expect(() => base64ToBytes("not base64!")).toThrow();
  });
});

describe("tryBase64ToBytes", () => {
  it("decodes what is base64", () => {
    expect(Array.from(tryBase64ToBytes("TWFu")!)).toEqual([0x4d, 0x61, 0x6e]);
    expect(tryBase64ToBytes("")).toEqual(new Uint8Array(0));
  });

  it("answers null for what is not", () => {
    expect(tryBase64ToBytes("not base64!")).toBeNull();
  });
});

describe("base64url", () => {
  it("uses - and _ and leaves the padding off", () => {
    expect(bytesToBase64Url(Uint8Array.from([0xfb, 0xff, 0xfe]))).toBe("-__-");
    expect(bytesToBase64Url(Uint8Array.from([0x4d]))).toBe("TQ");
    expect(bytesToBase64Url(Uint8Array.from([0x4d, 0x61]))).toBe("TWE");
  });

  it.each([0, 1, 2, 3, 4, 255, 4099])("reads back %i bytes it wrote, whatever padding they needed", (length) => {
    const bytes = pattern(length);

    expect(base64UrlToBytes(bytesToBase64Url(bytes))).toEqual(bytes);
  });

  it("agrees with Node's base64url on a large input", () => {
    const bytes = pattern(70_000);

    expect(bytesToBase64Url(bytes)).toBe(Buffer.from(bytes).toString("base64url"));
  });
});

describe("text", () => {
  it("carries text that is not Latin-1, which btoa alone refuses", () => {
    const text = "10 PRINT \"Grüße, 世界 🎹\"";
    expect(() => btoa(text)).toThrow();

    const encoded = utf8ToBase64(text);

    expect(encoded).toBe(Buffer.from(text, "utf8").toString("base64"));
    expect(base64ToUtf8(encoded)).toBe(text);
  });
});

describe("bytesToDataUrl", () => {
  it("is a data URL of the given type", () => {
    expect(bytesToDataUrl(Uint8Array.from([0x4d, 0x61, 0x6e]), "image/png")).toBe("data:image/png;base64,TWFu");
  });
});
