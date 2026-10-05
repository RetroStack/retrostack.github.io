/**
 * Reproducers for the Data Inspector's float formatting defect: the
 * trailing-zero trim was not anchored to a decimal point, so integral floats
 * lost their significant zeros - 100000 rendered as "1", 120000 as "12".
 */

import { renderHook } from "@testing-library/react";
import { formatInspectorValue, inspectBytes, useDataInspector } from "@/tools/binary-editor/hooks/useDataInspector";

/** Big-endian float32 bytes for a value. */
function float32BE(value: number): Uint8Array {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setFloat32(0, value, false);
  return new Uint8Array(buf);
}

function renderAt(data: Uint8Array) {
  return renderHook(() => useDataInspector({ data, offset: 0, endianMode: "big" })).result;
}

describe("useDataInspector float formatting", () => {
  it.each([
    [100000, "100000"],
    [120000, "120000"],
    [105000, "105000"],
    [-100000, "-100000"],
  ])("keeps the significant zeros of %d", (value, expected) => {
    const result = renderAt(float32BE(value));
    expect(result.current.formatValue("float32BE")).toBe(expected);
  });

  it("still trims genuine trailing zeros after the decimal point", () => {
    const result = renderAt(float32BE(1.5));
    expect(result.current.formatValue("float32BE")).toBe("1.5");
  });

  it("drops a decimal point left bare by the trim", () => {
    const result = renderAt(float32BE(2));
    expect(result.current.formatValue("float32BE")).toBe("2");
  });

  it("keeps NaN and infinity readable", () => {
    const result = renderAt(new Uint8Array([0x7f, 0xc0, 0x00, 0x00]));
    expect(result.current.formatValue("float32BE")).toBe("NaN");
    const inf = renderAt(new Uint8Array([0x7f, 0x80, 0x00, 0x00]));
    expect(inf.current.formatValue("float32BE")).toBe("+Infinity");
  });
});

describe("inspectBytes and formatInspectorValue", () => {
  it("reads every width both ways round from the offset", () => {
    const values = inspectBytes(new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x04]), 1);
    expect(values).toMatchObject({ uint8: 1, uint16LE: 0x0201, uint16BE: 0x0102, uint32LE: 0x04030201, uint32BE: 0x01020304, int64LE: null });
    expect(values.binary).toBe("00000001 00000010 00000011 00000100");
  });

  it("reads nothing past the end, which shows as a dash", () => {
    const values = inspectBytes(new Uint8Array([0xff]), 0);
    expect(values.int8).toBe(-1);
    expect(formatInspectorValue(values, "int16LE")).toBe("-");
    expect(formatInspectorValue(inspectBytes(new Uint8Array(0), 0), "uint8")).toBe("-");
  });
});
