import { parseCArray } from "../cArray";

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
