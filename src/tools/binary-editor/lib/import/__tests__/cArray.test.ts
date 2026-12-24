import { CArrayParseError, parseCArray } from "../cArray";

describe("parseCArray", () => {
  it("unpacks uint16_t elements low byte first by default", () => {
    const result = parseCArray("const uint16_t rom[2] = { 0x1234, 0x5678 };");

    expect(result.data).toEqual(new Uint8Array([0x34, 0x12, 0x78, 0x56]));
    expect(result.dataType).toBe("uint16_t");
    expect(result.warnings).toEqual([]);
  });

  it("honours a byte-order marker", () => {
    const result = parseCArray("/* Element byte order: big-endian */\nconst uint16_t rom[1] = { 0x1234 };");

    expect(result.data).toEqual(new Uint8Array([0x12, 0x34]));
  });

  it("unpacks uint32_t elements", () => {
    const result = parseCArray("static const uint32_t rom[] = { 0x67452301 };");

    expect(result.data).toEqual(new Uint8Array([0x01, 0x23, 0x45, 0x67]));
  });

  it("trims the exporter's zero padding using the declared byte size", () => {
    const result = parseCArray("#define ROM_SIZE 5\nconst uint32_t rom[2] = { 0x04030201, 0x00000005 };");

    expect(result.data).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
  });

  it("does not trim when the declared size is not just padding", () => {
    const result = parseCArray("#define ROM_SIZE 2\nconst uint32_t rom[2] = { 0x04030201, 0x08070605 };");

    expect(result.data).toHaveLength(8);
  });

  it("still warns about a byte value out of range", () => {
    const result = parseCArray("uint8_t rom[] = { 0x1234, 0x01 };");

    expect(result.data).toEqual(new Uint8Array([0x34, 0x01]));
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/index 0/);
  });

  it("warns about a value wider than the element", () => {
    const result = parseCArray("uint16_t rom[] = { 0x12345 };");

    expect(result.data).toEqual(new Uint8Array([0x45, 0x23]));
    expect(result.warnings).toHaveLength(1);
  });
});

/*
 * Signed values and literal suffixes. A negative decimal was turned into a
 * byte before the element's size was looked at, so -1 in an int16_t array came
 * out as FF 00: 255, not -1. And `0x12u`, which compilers and other exporters
 * write, stopped the import at "Cannot parse value".
 */
describe("parseCArray: signs and suffixes", () => {
  it("wraps a negative value to the element's width", () => {
    expect(parseCArray("const int16_t rom[] = { -1, -2 };").data).toEqual(new Uint8Array([0xff, 0xff, 0xfe, 0xff]));
    expect(parseCArray("const int32_t rom[] = { -1 };").data).toEqual(new Uint8Array([0xff, 0xff, 0xff, 0xff]));
    expect(parseCArray("/* Element byte order: big-endian */\nconst int16_t rom[] = { -2 };").data).toEqual(new Uint8Array([0xff, 0xfe]));
  });

  it("still reads a negative byte as before, with no warning down to -128", () => {
    const result = parseCArray("const int8_t rom[] = { -1, -128 };");

    expect(result.data).toEqual(new Uint8Array([0xff, 0x80]));
    expect(result.warnings).toEqual([]);
  });

  it("warns below the lowest value the element can hold, and wraps", () => {
    const bytes = parseCArray("const int8_t rom[] = { -129 };");
    expect(bytes.data).toEqual(new Uint8Array([0x7f]));
    expect(bytes.warnings).toEqual(["Value at index 0 (-129) out of byte range, truncating"]);

    const words = parseCArray("const int16_t rom[] = { -32768, -32769 };");
    expect(words.data).toEqual(new Uint8Array([0x00, 0x80, 0xff, 0x7f]));
    expect(words.warnings).toEqual(["Value at index 1 (-32769) out of 16-bit range, truncating"]);
  });

  it("reads a sign in front of a hex, octal or binary literal", () => {
    expect(parseCArray("const int8_t rom[] = { -0x10, -010, -0b1, +5 };").data).toEqual(new Uint8Array([0xf0, 0xf8, 0xff, 5]));
  });

  it("reads literals with an unsigned or long suffix", () => {
    const result = parseCArray("const uint8_t rom[] = { 0x12u, 10U, 0xFFul, 7L, 0b11u };");

    expect(result.data).toEqual(new Uint8Array([0x12, 10, 0xff, 7, 3]));
    expect(result.warnings).toEqual([]);
  });

  it("reads wide suffixed values, and a bare list of them", () => {
    expect(parseCArray("const uint32_t rom[] = { 0x89ABCDEFUL };").data).toEqual(new Uint8Array([0xef, 0xcd, 0xab, 0x89]));
    expect(parseCArray("0x12u, -1, 0x34UL").data).toEqual(new Uint8Array([0x12, 0xff, 0x34]));
  });

  it("does not take the letter of a character literal for a suffix", () => {
    expect(parseCArray("const char rom[] = { 'u', 'L', 'l' };").data).toEqual(new Uint8Array([0x75, 0x4c, 0x6c]));
  });

  it("still refuses what is not a number", () => {
    // Said once: the element's own refusal used to keep its prefix inside this one's.
    expect(() => parseCArray("const uint8_t rom[] = { 0x12, twelve };")).toThrow(new CArrayParseError("At index 1: Cannot parse value: twelve"));
    expect(new CArrayParseError("At index 1: Cannot parse value: twelve").message).toBe("C Array parse error: At index 1: Cannot parse value: twelve");
    expect(() => parseCArray("const uint8_t rom[] = { 0x12, u };")).toThrow(/Cannot parse value: u/);
    expect(() => parseCArray("const uint8_t rom[] = { 0x12, - };")).toThrow(/Cannot parse value: -/);
  });
});
