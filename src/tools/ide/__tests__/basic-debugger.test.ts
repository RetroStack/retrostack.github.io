import { parseMBF32, readBasicVariables } from "@/tools/ide/lib/core/basic/variable-reader";

// ---------------------------------------------------------------------------
// Microsoft Binary Format (MBF) float parsing
// ---------------------------------------------------------------------------

describe("parseMBF32", () => {
  it("parses zero (exponent = 0)", () => {
    expect(parseMBF32(0, 0, 0, 0)).toBe(0);
  });

  it("parses 1.0", () => {
    // MBF32 for 1.0: exponent=129 (128+1), mantissa=0x000000 (implicit 1.0)
    // [129] [00] [00] [00] → sign=+, mantissa=0x800000, exp=129-128-24=-23
    // 1 * 0x800000 * 2^-23 = 8388608 * 2^-23 = 1.0
    expect(parseMBF32(129, 0x00, 0x00, 0x00)).toBeCloseTo(1.0, 5);
  });

  it("parses -1.0", () => {
    // Same as 1.0 but sign bit set (b1 high bit)
    expect(parseMBF32(129, 0x80, 0x00, 0x00)).toBeCloseTo(-1.0, 5);
  });

  it("parses 10.0", () => {
    // MBF32 for 10.0: exponent=132, mantissa=0x200000
    // 10 = 1.01 * 2^3 → exponent = 128+3+1 = 132
    // mantissa bits: 0100000... → byte1=0x20, byte2=0x00, byte3=0x00
    expect(parseMBF32(132, 0x20, 0x00, 0x00)).toBeCloseTo(10.0, 5);
  });

  it("parses 0.5", () => {
    // MBF32 for 0.5: exponent=128, mantissa=0x000000 (implicit 1.0 * 2^-1)
    expect(parseMBF32(128, 0x00, 0x00, 0x00)).toBeCloseTo(0.5, 5);
  });

  it("parses 100.0", () => {
    // 100 = 1.1001 * 2^6 → exponent=128+6+1=135
    // mantissa: 1001000... → 0x48, 0x00, 0x00 → but high bit is sign, so 0x48
    expect(parseMBF32(135, 0x48, 0x00, 0x00)).toBeCloseTo(100.0, 5);
  });

  it("parses small positive number", () => {
    const val = parseMBF32(120, 0x00, 0x00, 0x00);
    expect(val).toBeGreaterThan(0);
    expect(val).toBeLessThan(1);
  });
});

// ---------------------------------------------------------------------------
// Variable table reader
// ---------------------------------------------------------------------------

describe("readBasicVariables", () => {
  it("reads empty variable table", () => {
    const mem = new Uint8Array(10).fill(0);
    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 10);
    expect(vars).toHaveLength(0);
  });

  it("reads a single float variable", () => {
    // Variable "A" with value 1.0
    // Name: 0x41 ('A'), 0x00 (no second char)
    // Value: MBF32 for 1.0 = [129, 0x00, 0x00, 0x00]
    const mem = new Uint8Array([
      0x41, 0x00,          // name: A
      129, 0x00, 0x00, 0x00, // MBF32: 1.0
      0x00, 0x00,          // end marker
    ]);
    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 8);
    expect(vars).toHaveLength(1);
    expect(vars[0].name).toBe("A");
    expect(vars[0].type).toBe("number");
    expect(vars[0].value).toBeCloseTo(1.0, 5);
  });

  it("reads a two-letter variable name", () => {
    const mem = new Uint8Array([
      0x41, 0x42,          // name: AB
      129, 0x00, 0x00, 0x00, // MBF32: 1.0
      0x00, 0x00,
    ]);
    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 8);
    expect(vars).toHaveLength(1);
    expect(vars[0].name).toBe("AB");
  });

  it("reads an integer variable (% type)", () => {
    // Integer variable "N%" — name byte 2 has high bit set
    const mem = new Uint8Array([
      0x4e, 0x80,          // name: N, byte2 high bit = integer
      0x2a, 0x00,          // value: 42 (16-bit LE)
      0x00, 0x00,
    ]);
    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 6);
    expect(vars).toHaveLength(1);
    expect(vars[0].name).toBe("N%");
    expect(vars[0].type).toBe("integer");
    expect(vars[0].value).toBe(42);
  });

  it("reads negative integer", () => {
    const mem = new Uint8Array([
      0x4e, 0x80,          // N%
      0xd6, 0xff,          // -42 as 16-bit signed LE (0xFFD6)
      0x00, 0x00,
    ]);
    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 6);
    expect(vars[0].value).toBe(-42);
  });

  it("reads a string variable", () => {
    // String variable "A$" — name byte 1 has high bit set
    // Descriptor: length=5, pointer=0x0020
    const strData = "HELLO";
    const mem = new Uint8Array(40);
    // Name
    mem[0] = 0xc1; // 'A' | 0x80 (string flag on byte 1)
    mem[1] = 0x00;
    // Descriptor
    mem[2] = 5;    // length
    mem[3] = 0x20; // string address low
    mem[4] = 0x00; // string address high
    // End marker
    mem[5] = 0x00;
    mem[6] = 0x00;
    // String data at address 0x20
    for (let i = 0; i < strData.length; i++) {
      mem[0x20 + i] = strData.charCodeAt(i);
    }

    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 7);
    expect(vars).toHaveLength(1);
    expect(vars[0].name).toBe("A$");
    expect(vars[0].type).toBe("string");
    expect(vars[0].value).toBe('"HELLO"');
  });

  it("reads multiple variables", () => {
    const mem = new Uint8Array([
      // Float A = 1.0
      0x41, 0x00, 129, 0x00, 0x00, 0x00,
      // Integer N% = 10
      0x4e, 0x80, 0x0a, 0x00,
      // End
      0x00, 0x00,
    ]);
    const readByte = (addr: number) => mem[addr] ?? 0;
    const vars = readBasicVariables(readByte, 0, 12);
    expect(vars).toHaveLength(2);
    expect(vars[0].name).toBe("A");
    expect(vars[1].name).toBe("N%");
  });

  it("respects varEnd boundary", () => {
    const mem = new Uint8Array([
      0x41, 0x00, 129, 0x00, 0x00, 0x00, // A = 1.0
      0x42, 0x00, 129, 0x00, 0x00, 0x00, // B = 1.0 (but past boundary)
    ]);
    const readByte = (addr: number) => mem[addr] ?? 0;
    // Only allow reading up to offset 6 — should only get A
    const vars = readBasicVariables(readByte, 0, 6);
    expect(vars).toHaveLength(1);
    expect(vars[0].name).toBe("A");
  });
});
