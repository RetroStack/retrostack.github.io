/**
 * Reading a BASIC program's simple variables out of the machine.
 *
 * A dialect names the two cells its interpreter keeps the table's bounds in,
 * and how the table is laid out. A dialect that names no layout is not read:
 * Level I keeps A to Z in cells of their own.
 *
 * The layouts are the interpreters' own. Level II's was read off a table the
 * ROM built. The reader that was here took it for two name bytes with the
 * type in their top bits, which is nearer the C64's, so it read every entry
 * of a real Level II table as something else.
 *
 * @module tools/ide/lib/core/basic/variable-reader
 */

import type { BasicDialect, BasicVariable, VariableTableLayout } from "@/tools/ide/lib/types/basic";

type ReadByte = (address: number) => number;

/**
 * A Microsoft binary float. The mantissa's bytes come from the most
 * significant, whose top bit is the sign: the 1 a mantissa always starts
 * with is not stored. An exponent of zero is the number zero.
 */
function microsoftFloat(exponent: number, mantissa: number[], digits: number): number {
  if (exponent === 0) return 0;
  const magnitude = mantissa.reduce((sum, byte, i) => sum * 256 + (i === 0 ? byte | 0x80 : byte), 0);
  const value = (mantissa[0] & 0x80 ? -1 : 1) * magnitude * 2 ** (exponent - 128 - 8 * mantissa.length);
  // To the digits the format holds: a tenth in 24 bits is not 0.100000001490116.
  return Number(value.toPrecision(digits));
}

/** A string's characters in quotes, with a question mark for one that does not print. */
function quoted(readByte: ReadByte, address: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i++) {
    const code = readByte((address + i) & 0xffff);
    text += code >= 0x20 && code < 0x7f ? String.fromCharCode(code) : "?";
  }
  return `"${text}"`;
}

const signed16 = (value: number) => (value >= 0x8000 ? value - 0x10000 : value);
const bytesAt = (readByte: ReadByte, address: number, count: number) => Array.from({ length: count }, (_, i) => readByte(address + i));
/** A name of one or two characters, without the top bits a dialect keeps a type in. */
const nameOf = (first: number, second: number) => String.fromCharCode(first & 0x7f) + (second & 0x7f ? String.fromCharCode(second & 0x7f) : "");

/**
 * TRS-80 Level II. An entry is the size of its value, which is also its type
 * (2 an integer, 3 a string, 4 a single, 8 a double), then the second
 * character of the name, the first, and the value.
 */
function level2Variables(readByte: ReadByte, start: number, end: number): BasicVariable[] {
  const variables: BasicVariable[] = [];
  for (let entry = start; entry + 3 <= end; ) {
    const size = readByte(entry);
    const address = entry + 3;
    // No size a variable has, or cut short by the end: this is not the table, or not all of it.
    if (![2, 3, 4, 8].includes(size) || address + size > end) break;
    const name = nameOf(readByte(entry + 2), readByte(entry + 1));
    const value = bytesAt(readByte, address, size);
    if (size === 2) variables.push({ name: `${name}%`, type: "integer", value: signed16(value[0] | (value[1] << 8)), address });
    else if (size === 3) variables.push({ name: `${name}$`, type: "string", value: quoted(readByte, value[1] | (value[2] << 8), value[0]), address });
    // The exponent is the last byte; the mantissa runs up to it from its least significant.
    else variables.push({ name: size === 8 ? `${name}#` : name, type: "number", value: microsoftFloat(value[size - 1], value.slice(0, -1).reverse(), size === 8 ? 16 : 7), address });
    entry = address + size;
  }
  return variables;
}

/**
 * Commodore BASIC V2. Seven bytes a variable: two of name, whose top bits are
 * the type (neither a number, both an integer, the second alone a string, the
 * first alone a function DEF FN defined), and five of value.
 */
function c64Variables(readByte: ReadByte, start: number, end: number): BasicVariable[] {
  const variables: BasicVariable[] = [];
  for (let entry = start; entry + 7 <= end; entry += 7) {
    const [first, second] = bytesAt(readByte, entry, 2);
    const name = nameOf(first, second);
    const address = entry + 2;
    const value = bytesAt(readByte, address, 5);
    if (first & 0x80) {
      // An integer has its high byte first. With the first top bit alone it is a function, which is no variable.
      if (second & 0x80) variables.push({ name: `${name}%`, type: "integer", value: signed16((value[0] << 8) | value[1]), address });
    } else if (second & 0x80) {
      variables.push({ name: `${name}$`, type: "string", value: quoted(readByte, value[1] | (value[2] << 8), value[0]), address });
    } else {
      variables.push({ name, type: "number", value: microsoftFloat(value[0], value.slice(1), 9), address });
    }
  }
  return variables;
}

const LAYOUTS: Record<VariableTableLayout, (readByte: ReadByte, start: number, end: number) => BasicVariable[]> = {
  "trs80-level2": level2Variables,
  "c64-v2": c64Variables,
};

/**
 * The dialect's simple variables as the machine holds them now, each with
 * the address of its value. Null for a dialect whose table this cannot read,
 * which is not the same as a program that has set none.
 */
export function readBasicVariables(readByte: ReadByte, dialect: BasicDialect): BasicVariable[] | null {
  if (!dialect.variableTableLayout) return null;
  const pointer = (address: number) => readByte(address) | (readByte(address + 1) << 8);
  const { startAddress, endAddress } = dialect.variableTablePointers;
  return LAYOUTS[dialect.variableTableLayout](readByte, pointer(startAddress), pointer(endAddress));
}
