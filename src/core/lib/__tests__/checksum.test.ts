/**
 * crc32 and sha256Hex: one implementation of each, for every tool that needs one.
 */
import { crc32, sha256Hex } from "../checksum";

const ascii = (text: string) => new TextEncoder().encode(text);

describe("crc32", () => {
  it("gives the standard check value", () => {
    // The CRC-32 of "123456789" is the value every implementation is checked against.
    expect(crc32(ascii("123456789"))).toBe(0xcbf43926);
  });

  it("is zero for no bytes, and unsigned for any", () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
    // 0xFF alone has its top bit set: a signed result would be negative.
    expect(crc32(new Uint8Array([0xff]))).toBe(0xff000000);
  });

  it("covers the bytes of a view, not the buffer under it", () => {
    const whole = ascii("xx123456789yy");

    expect(crc32(whole.subarray(2, 11))).toBe(0xcbf43926);
  });

  it("gives the same answer every time, from its one table", () => {
    const bytes = Uint8Array.from({ length: 4096 }, (_, i) => (i * 31) & 0xff);

    expect(crc32(bytes)).toBe(crc32(bytes));
    expect(crc32(bytes)).not.toBe(crc32(bytes.subarray(1)));
  });
});

describe("sha256Hex", () => {
  it("gives the published digests, in lowercase hex", async () => {
    await expect(sha256Hex(ascii("abc"))).resolves.toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    await expect(sha256Hex(new Uint8Array(0))).resolves.toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  it("covers the bytes of a view, not the buffer under it", async () => {
    const whole = ascii("xxabcyy");

    await expect(sha256Hex(whole.subarray(2, 5))).resolves.toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
