/**
 * The data inspector, over every type it offers.
 *
 * `useDataInspector.test.ts` covers `formatValue`'s float formatting and
 * nothing else — four assertions, all on `float32BE`. This is the table the
 * plan's checklist asks for: all eighteen numeric readings against one known
 * buffer, in both endiannesses.
 *
 * The expectations are written as literals rather than derived from a
 * `DataView` in the test. Deriving them would re-run the implementation and
 * assert only that it agrees with itself.
 */
import { renderHook } from "@testing-library/react";
import { useDataInspector } from "../useDataInspector";

/** 0x01..0x08 — every byte distinct, so a byte-order mistake cannot hide. */
const BUFFER = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);

function at(offset: number, data: Uint8Array = BUFFER) {
  // `endianMode` is required by the type even though the hook never reads it;
  // see the last describe in this file.
  return renderHook(() => useDataInspector({ data, offset, endianMode: "little" })).result.current;
}

describe("integer readings at offset 0", () => {
  const values = at(0).values;

  it.each([
    ["int8", 1],
    ["uint8", 1],
    ["int16LE", 0x0201],
    ["int16BE", 0x0102],
    ["uint16LE", 0x0201],
    ["uint16BE", 0x0102],
    ["int32LE", 0x04030201],
    ["int32BE", 0x01020304],
    ["uint32LE", 0x04030201],
    ["uint32BE", 0x01020304],
  ] as const)("%s reads %d", (key, expected) => {
    expect(values[key]).toBe(expected);
  });

  it.each([
    ["int64LE", BigInt("0x0807060504030201")],
    ["int64BE", BigInt("0x0102030405060708")],
    ["uint64LE", BigInt("0x0807060504030201")],
    ["uint64BE", BigInt("0x0102030405060708")],
  ] as const)("%s reads %s", (key, expected) => {
    expect(values[key]).toBe(expected);
  });
});

describe("signedness", () => {
  // 0xFF bytes: the same bits read as -1 signed and as the maximum unsigned.
  const values = at(0, new Uint8Array([0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff])).values;

  it.each([
    ["int8", -1],
    ["int16LE", -1],
    ["int16BE", -1],
    ["int32LE", -1],
    ["int32BE", -1],
  ] as const)("%s reads %d", (key, expected) => {
    expect(values[key]).toBe(expected);
  });

  it.each([
    ["uint8", 255],
    ["uint16LE", 65535],
    ["uint32BE", 4294967295],
  ] as const)("%s reads %d", (key, expected) => {
    expect(values[key]).toBe(expected);
  });

  it("reads the 64-bit pair as -1 and as the full unsigned range", () => {
    expect(values.int64BE).toBe(BigInt(-1));
    expect(values.uint64BE).toBe(BigInt("18446744073709551615"));
  });
});

describe("floating point", () => {
  it("reads a known float32 in both orders", () => {
    // 0x3F800000 big-endian is 1.0; the same bytes reversed are not.
    const values = at(0, new Uint8Array([0x3f, 0x80, 0x00, 0x00])).values;
    expect(values.float32BE).toBe(1);
    expect(values.float32LE).not.toBe(1);
  });

  it("reads a known float64 in both orders", () => {
    const values = at(0, new Uint8Array([0x3f, 0xf0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])).values;
    expect(values.float64BE).toBe(1);
    expect(values.float64LE).not.toBe(1);
  });
});

describe("the offset", () => {
  it("reads from the offset, not the start", () => {
    expect(at(4).values.uint8).toBe(0x05);
    expect(at(4).values.uint16BE).toBe(0x0506);
  });

  it("reads a width that ends exactly on the last byte", () => {
    // The boundary the readers guard with `offset + N - 1 >= length`. A
    // four-byte read at offset 4 of an eight-byte buffer ends on the last byte
    // and is valid.
    expect(at(4).values.uint32BE).toBe(0x05060708);
  });

  it("returns null for a width that would run past the end", () => {
    expect(at(5).values.uint32BE).toBeNull();
    expect(at(5).values.uint16BE).toBe(0x0607);
  });

  it("returns the empty shape for an offset outside the buffer", () => {
    const values = at(99).values;
    expect(values.uint8).toBeNull();
    expect(values.int64BE).toBeNull();
    expect(values.ascii).toBe("");
    expect(values.binary).toBe("");
  });

  it("counts the bytes left from the offset", () => {
    expect(at(0).availableBytes).toBe(8);
    expect(at(6).availableBytes).toBe(2);
    expect(at(99).availableBytes).toBe(0);
    expect(at(-1).availableBytes).toBe(0);
  });
});

describe("the text readings", () => {
  it("shows printable ASCII and dots for the rest", () => {
    const values = at(0, new Uint8Array([0x41, 0x42, 0x00, 0x7f, 0x43])).values;
    expect(values.ascii.startsWith("AB")).toBe(true);
    expect(values.ascii).toContain(".");
  });

  it("decodes a multi-byte UTF-8 sequence", () => {
    // "é" is C3 A9.
    expect(at(0, new Uint8Array([0xc3, 0xa9, 0x41])).values.utf8).toContain("é");
  });

  it("shows the bytes as binary digits", () => {
    expect(at(0, new Uint8Array([0b10101010])).values.binary).toContain("10101010");
  });
});

describe("formatValue", () => {
  // It takes a key and reads the value itself, rather than taking the value.
  it("shows a dash for a reading that does not fit", () => {
    expect(at(5).formatValue("uint32BE")).toBe("-");
  });

  it("renders an integer as digits", () => {
    expect(at(0).formatValue("uint16BE")).toBe("258");
  });

  it("renders a 64-bit reading without exponent notation", () => {
    expect(at(0).formatValue("uint64BE")).toBe("72623859790382856");
  });

  it("renders the text readings as themselves", () => {
    expect(at(0, new Uint8Array([0x41, 0x42])).formatValue("ascii")).toContain("AB");
  });
});

describe("the endianMode option", () => {
  it("is accepted and ignored", () => {
    // `useDataInspector` destructures only `{ data, offset }` at :183, so the
    // option is a no-op — and it is *required* by `UseDataInspectorOptions`,
    // so every caller is obliged to pass a value that changes nothing. Endianness is chosen at the panel layer instead, by picking
    // the LE or BE key. Pinned as current behaviour.
    const big = renderHook(() =>
      useDataInspector({ data: BUFFER, offset: 0, endianMode: "big" }),
    ).result.current;
    const little = renderHook(() =>
      useDataInspector({ data: BUFFER, offset: 0, endianMode: "little" }),
    ).result.current;

    expect(big.values).toEqual(little.values);
  });
});
