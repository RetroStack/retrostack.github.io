/**
 * Z80 Disassembler
 *
 * Decodes Z80 machine code into human-readable assembly mnemonics.
 * Handles all prefix groups (CB, ED, DD, FD, DDCB, FDCB) and produces
 * Zilog-syntax output with hex addresses and byte dumps.
 *
 * Used by the debugger's disassembly panel for real-time code display.
 */

export interface DisassembledInstruction {
  address: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  size: number;
  cycles?: number;
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

function hex8(n: number): string {
  return "0x" + (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

function hex16(n: number): string {
  return "0x" + (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function signed8(n: number): number {
  return n > 127 ? n - 256 : n;
}

// ---------------------------------------------------------------------------
// Z80 Disassembler
// ---------------------------------------------------------------------------

const Z80_REG8 = ["B", "C", "D", "E", "H", "L", "(HL)", "A"];
const Z80_REG16 = ["BC", "DE", "HL", "SP"];
const Z80_REG16_AF = ["BC", "DE", "HL", "AF"];
const Z80_CC = ["NZ", "Z", "NC", "C", "PO", "PE", "P", "M"];
const Z80_ALU_MN = ["ADD", "ADC", "SUB", "SBC", "AND", "XOR", "OR", "CP"];
const Z80_ROT = ["RLC", "RRC", "RL", "RR", "SLA", "SRA", "SLL", "SRL"];

function aluOperands(y: number, src: string): { mnemonic: string; operands: string } {
  const mn = Z80_ALU_MN[y];
  if (y === 0 || y === 1 || y === 3) {
    return { mnemonic: mn, operands: `A,${src}` };
  }
  return { mnemonic: mn, operands: src };
}

export function disassembleZ80(
  startAddress: number,
  count: number,
  readByte: (address: number) => number
): DisassembledInstruction[] {
  const result: DisassembledInstruction[] = [];
  let pc = startAddress;

  for (let i = 0; i < count; i++) {
    const instrAddr = pc;
    const bytes: number[] = [];

    const read = (): number => {
      const b = readByte(pc) & 0xff;
      bytes.push(b);
      pc++;
      return b;
    };

    const readWordVal = (): number => {
      const lo = read();
      const hi = read();
      return (hi << 8) | lo;
    };

    let mnemonic = "";
    let operands = "";

    const opcode = read();

    if (opcode === 0xcb) {
      const cb = read();
      ({ mnemonic, operands } = decodeCB(cb));
    } else if (opcode === 0xed) {
      ({ mnemonic, operands } = decodeED(read, readWordVal));
    } else if ((opcode === 0xdd || opcode === 0xfd) && [0xdd, 0xfd, 0xed].includes(readByte(pc) & 0xff)) {
      // A prefix that another prefix follows does nothing, and the CPU goes
      // by the second. It is a byte of its own here, and the next line
      // starts at the second: taken for this one's instruction, the second
      // was no instruction, and what followed was listed without either.
      mnemonic = "DB";
      operands = hex8(opcode);
    } else if (opcode === 0xdd || opcode === 0xfd) {
      const ixiy = opcode === 0xdd ? "IX" : "IY";
      const next = read();
      if (next === 0xcb) {
        const d = signed8(read());
        const cb = read();
        ({ mnemonic, operands } = decodeIXIYCB(ixiy, d, cb));
      } else {
        ({ mnemonic, operands } = decodeMainZ80(next, read, readWordVal, () => pc, ixiy));
      }
    } else {
      ({ mnemonic, operands } = decodeMainZ80(opcode, read, readWordVal, () => pc, null));
    }

    result.push({
      address: instrAddr,
      bytes: [...bytes],
      mnemonic,
      operands,
      size: bytes.length,
    });
  }

  return result;
}

function decodeCB(cb: number): { mnemonic: string; operands: string } {
  const r = cb & 0x07;
  const reg = Z80_REG8[r];
  const bit = (cb >> 3) & 0x07;
  if (cb < 0x40) return { mnemonic: Z80_ROT[bit], operands: reg };
  if (cb < 0x80) return { mnemonic: "BIT", operands: `${bit},${reg}` };
  if (cb < 0xc0) return { mnemonic: "RES", operands: `${bit},${reg}` };
  return { mnemonic: "SET", operands: `${bit},${reg}` };
}

function decodeIXIYCB(
  ixiy: string,
  d: number,
  cb: number
): { mnemonic: string; operands: string } {
  const dStr = d >= 0 ? `(${ixiy}+${d})` : `(${ixiy}${d})`;
  const bit = (cb >> 3) & 0x07;
  // The low three bits name a register that also receives the result (undocumented;
  // z=6 is the documented memory-only form). BIT writes nothing, so it has no variant.
  const z = cb & 0x07;
  const copy = z === 6 ? "" : `,${Z80_REG8[z]}`;
  if (cb < 0x40) return { mnemonic: Z80_ROT[bit], operands: `${dStr}${copy}` };
  if (cb < 0x80) return { mnemonic: "BIT", operands: `${bit},${dStr}` };
  if (cb < 0xc0) return { mnemonic: "RES", operands: `${bit},${dStr}${copy}` };
  return { mnemonic: "SET", operands: `${bit},${dStr}${copy}` };
}

function decodeED(
  read: () => number,
  readWordVal: () => number
): { mnemonic: string; operands: string } {
  const ed = read();
  const x = (ed >> 6) & 0x03;
  const y = (ed >> 3) & 0x07;
  const z = ed & 0x07;
  const p = (y >> 1) & 0x03;
  const q = y & 0x01;

  if (x === 1) {
    if (z === 0) {
      if (y === 6) return { mnemonic: "IN", operands: "(C)" };
      return { mnemonic: "IN", operands: `${Z80_REG8[y]},(C)` };
    }
    if (z === 1) {
      if (y === 6) return { mnemonic: "OUT", operands: "(C),0" };
      return { mnemonic: "OUT", operands: `(C),${Z80_REG8[y]}` };
    }
    if (z === 2) {
      return q === 0
        ? { mnemonic: "SBC", operands: `HL,${Z80_REG16[p]}` }
        : { mnemonic: "ADC", operands: `HL,${Z80_REG16[p]}` };
    }
    if (z === 3) {
      const nn = readWordVal();
      return q === 0
        ? { mnemonic: "LD", operands: `(${hex16(nn)}),${Z80_REG16[p]}` }
        : { mnemonic: "LD", operands: `${Z80_REG16[p]},(${hex16(nn)})` };
    }
    if (z === 4) return { mnemonic: "NEG", operands: "" };
    if (z === 5) {
      return y === 1
        ? { mnemonic: "RETI", operands: "" }
        : { mnemonic: "RETN", operands: "" };
    }
    if (z === 6) {
      const imModes = ["0", "0", "1", "2", "0", "0", "1", "2"];
      return { mnemonic: "IM", operands: imModes[y] };
    }
    if (z === 7) {
      const ops: [string, string][] = [
        ["LD", "I,A"], ["LD", "R,A"], ["LD", "A,I"], ["LD", "A,R"],
        ["RRD", ""], ["RLD", ""], ["NOP", ""], ["NOP", ""],
      ];
      return { mnemonic: ops[y][0], operands: ops[y][1] };
    }
  }

  if (x === 2 && y >= 4 && z <= 3) {
    const blkOps: Record<string, string> = {
      "4,0": "LDI", "5,0": "LDD", "6,0": "LDIR", "7,0": "LDDR",
      "4,1": "CPI", "5,1": "CPD", "6,1": "CPIR", "7,1": "CPDR",
      "4,2": "INI", "5,2": "IND", "6,2": "INIR", "7,2": "INDR",
      "4,3": "OUTI", "5,3": "OUTD", "6,3": "OTIR", "7,3": "OTDR",
    };
    const key = `${y},${z}`;
    if (blkOps[key]) return { mnemonic: blkOps[key], operands: "" };
  }

  return { mnemonic: "DB", operands: `0xED,${hex8(ed)}` };
}

function decodeMainZ80(
  opcode: number,
  read: () => number,
  readWordVal: () => number,
  getPC: () => number,
  ixiy: string | null
): { mnemonic: string; operands: string } {
  const hlName = ixiy ?? "HL";
  const hName = ixiy ? `${ixiy}H` : "H";
  const lName = ixiy ? `${ixiy}L` : "L";

  function reg8name(idx: number): string {
    if (idx === 4) return hName;
    if (idx === 5) return lName;
    if (idx === 6) {
      if (ixiy) {
        const d = signed8(read());
        return d >= 0 ? `(${ixiy}+${d})` : `(${ixiy}${d})`;
      }
      return "(HL)";
    }
    return Z80_REG8[idx];
  }

  function reg8plain(idx: number): string {
    return Z80_REG8[idx];
  }

  function rp(idx: number): string {
    if (idx === 2) return hlName;
    return Z80_REG16[idx];
  }

  function rpAf(idx: number): string {
    if (idx === 2) return hlName;
    return Z80_REG16_AF[idx];
  }

  const x = (opcode >> 6) & 0x03;
  const y = (opcode >> 3) & 0x07;
  const z = opcode & 0x07;
  const p = (y >> 1) & 0x03;
  const q = y & 0x01;

  if (x === 0) {
    if (z === 0) {
      if (y === 0) return { mnemonic: "NOP", operands: "" };
      if (y === 1) return { mnemonic: "EX", operands: "AF,AF'" };
      if (y === 2) {
        const d = signed8(read());
        return { mnemonic: "DJNZ", operands: hex16((getPC() + d) & 0xffff) };
      }
      if (y === 3) {
        const d = signed8(read());
        return { mnemonic: "JR", operands: hex16((getPC() + d) & 0xffff) };
      }
      const d = signed8(read());
      return { mnemonic: "JR", operands: `${Z80_CC[y - 4]},${hex16((getPC() + d) & 0xffff)}` };
    }
    if (z === 1) {
      if (q === 0) {
        const nn = readWordVal();
        return { mnemonic: "LD", operands: `${rp(p)},${hex16(nn)}` };
      }
      return { mnemonic: "ADD", operands: `${hlName},${rp(p)}` };
    }
    if (z === 2) {
      if (q === 0) {
        if (p === 0) return { mnemonic: "LD", operands: "(BC),A" };
        if (p === 1) return { mnemonic: "LD", operands: "(DE),A" };
        if (p === 2) {
          const nn = readWordVal();
          return { mnemonic: "LD", operands: `(${hex16(nn)}),${hlName}` };
        }
        const nn = readWordVal();
        return { mnemonic: "LD", operands: `(${hex16(nn)}),A` };
      } else {
        if (p === 0) return { mnemonic: "LD", operands: "A,(BC)" };
        if (p === 1) return { mnemonic: "LD", operands: "A,(DE)" };
        if (p === 2) {
          const nn = readWordVal();
          return { mnemonic: "LD", operands: `${hlName},(${hex16(nn)})` };
        }
        const nn = readWordVal();
        return { mnemonic: "LD", operands: `A,(${hex16(nn)})` };
      }
    }
    if (z === 3) {
      return q === 0
        ? { mnemonic: "INC", operands: rp(p) }
        : { mnemonic: "DEC", operands: rp(p) };
    }
    if (z === 4) return { mnemonic: "INC", operands: reg8name(y) };
    if (z === 5) return { mnemonic: "DEC", operands: reg8name(y) };
    if (z === 6) {
      const target = reg8name(y);
      const n = read();
      return { mnemonic: "LD", operands: `${target},${hex8(n)}` };
    }
    const misc07 = ["RLCA", "RRCA", "RLA", "RRA", "DAA", "CPL", "SCF", "CCF"];
    return { mnemonic: misc07[y], operands: "" };
  }

  if (x === 1) {
    if (opcode === 0x76) return { mnemonic: "HALT", operands: "" };
    const dst = y;
    const src = z;

    if (ixiy && (dst === 6 || src === 6)) {
      if (dst === 6) {
        const d = signed8(read());
        const dStr = d >= 0 ? `(${ixiy}+${d})` : `(${ixiy}${d})`;
        return { mnemonic: "LD", operands: `${dStr},${reg8plain(src)}` };
      }
      const d = signed8(read());
      const dStr = d >= 0 ? `(${ixiy}+${d})` : `(${ixiy}${d})`;
      return { mnemonic: "LD", operands: `${reg8plain(dst)},${dStr}` };
    }
    return { mnemonic: "LD", operands: `${reg8name(dst)},${reg8name(src)}` };
  }

  if (x === 2) {
    if (ixiy && z === 6) {
      // ALU op with (IX+d) / (IY+d)
      const src = reg8name(z);
      return aluOperands(y, src);
    }
    return aluOperands(y, reg8name(z));
  }

  // x === 3
  if (z === 0) return { mnemonic: "RET", operands: Z80_CC[y] };
  if (z === 1) {
    if (q === 0) return { mnemonic: "POP", operands: rpAf(p) };
    if (p === 0) return { mnemonic: "RET", operands: "" };
    if (p === 1) return { mnemonic: "EXX", operands: "" };
    if (p === 2) return { mnemonic: "JP", operands: `(${hlName})` };
    return { mnemonic: "LD", operands: `SP,${hlName}` };
  }
  if (z === 2) {
    const nn = readWordVal();
    return { mnemonic: "JP", operands: `${Z80_CC[y]},${hex16(nn)}` };
  }
  if (z === 3) {
    if (y === 0) {
      const nn = readWordVal();
      return { mnemonic: "JP", operands: hex16(nn) };
    }
    if (y === 2) {
      const n = read();
      return { mnemonic: "OUT", operands: `(${hex8(n)}),A` };
    }
    if (y === 3) {
      const n = read();
      return { mnemonic: "IN", operands: `A,(${hex8(n)})` };
    }
    if (y === 4) return { mnemonic: "EX", operands: `(SP),${hlName}` };
    if (y === 5) return { mnemonic: "EX", operands: "DE,HL" };
    if (y === 6) return { mnemonic: "DI", operands: "" };
    if (y === 7) return { mnemonic: "EI", operands: "" };
    return { mnemonic: "DB", operands: hex8(opcode) };
  }
  if (z === 4) {
    const nn = readWordVal();
    return { mnemonic: "CALL", operands: `${Z80_CC[y]},${hex16(nn)}` };
  }
  if (z === 5) {
    if (q === 0) return { mnemonic: "PUSH", operands: rpAf(p) };
    if (p === 0) {
      const nn = readWordVal();
      return { mnemonic: "CALL", operands: hex16(nn) };
    }
    return { mnemonic: "DB", operands: hex8(opcode) };
  }
  if (z === 6) {
    const n = read();
    return aluOperands(y, hex8(n));
  }
  if (z === 7) return { mnemonic: "RST", operands: hex8(y * 8) };

  return { mnemonic: "DB", operands: hex8(opcode) };
}
