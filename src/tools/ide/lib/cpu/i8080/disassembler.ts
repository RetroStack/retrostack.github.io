/**
 * Intel 8080 / 8085 Disassembler
 *
 * Decodes 8080/8085 machine code into Intel-syntax assembly mnemonics.
 * The 8085 mode additionally decodes RIM (0x20) and SIM (0x30).
 */

export interface DisassembledInstruction {
  address: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  size: number;
}

const I8080_REGS = ["B", "C", "D", "E", "H", "L", "M", "A"];
const I8080_RPS = ["B", "D", "H", "SP"];
const I8080_RPS_PSW = ["B", "D", "H", "PSW"];

/**
 * A number as Intel's assemblers write it: its hex digits and an H, with a
 * zero in front when the first digit is a letter. Without the zero it is a
 * name: `JMP C000H` was listed and exported, and would not assemble again.
 */
function intelHex(n: number, digits: number): string {
  const hex = n.toString(16).toUpperCase().padStart(digits, "0");
  return `${/^[A-F]/.test(hex) ? "0" : ""}${hex}H`;
}

const intelHex8 = (n: number): string => intelHex(n & 0xff, 2);
const intelHex16 = (n: number): string => intelHex(n & 0xffff, 4);

export function disassemble8080(
  startAddress: number,
  count: number,
  readByte: (address: number) => number,
  is8085: boolean = false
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

    const opcode = read();
    let mnemonic = "";
    let operands = "";

    const x = (opcode >> 6) & 0x03;
    const y = (opcode >> 3) & 0x07;
    const z = opcode & 0x07;
    const p = (y >> 1) & 0x03;
    const q = y & 0x01;

    if (x === 0) {
      if (z === 0) {
        if (opcode === 0x20 && is8085) {
          mnemonic = "RIM";
        } else if (opcode === 0x30 && is8085) {
          mnemonic = "SIM";
        } else {
          mnemonic = "NOP";
        }
      } else if (z === 1) {
        if (q === 0) {
          const nn = readWordVal();
          mnemonic = "LXI";
          operands = `${I8080_RPS[p]},${intelHex16(nn)}`;
        } else {
          mnemonic = "DAD";
          operands = I8080_RPS[p];
        }
      } else if (z === 2) {
        if (q === 0) {
          if (p === 0) { mnemonic = "STAX"; operands = "B"; }
          else if (p === 1) { mnemonic = "STAX"; operands = "D"; }
          else if (p === 2) { mnemonic = "SHLD"; operands = intelHex16(readWordVal()); }
          else { mnemonic = "STA"; operands = intelHex16(readWordVal()); }
        } else {
          if (p === 0) { mnemonic = "LDAX"; operands = "B"; }
          else if (p === 1) { mnemonic = "LDAX"; operands = "D"; }
          else if (p === 2) { mnemonic = "LHLD"; operands = intelHex16(readWordVal()); }
          else { mnemonic = "LDA"; operands = intelHex16(readWordVal()); }
        }
      } else if (z === 3) {
        mnemonic = q === 0 ? "INX" : "DCX";
        operands = I8080_RPS[p];
      } else if (z === 4) {
        mnemonic = "INR";
        operands = I8080_REGS[y];
      } else if (z === 5) {
        mnemonic = "DCR";
        operands = I8080_REGS[y];
      } else if (z === 6) {
        mnemonic = "MVI";
        operands = `${I8080_REGS[y]},${intelHex8(read())}`;
      } else {
        const misc = ["RLC", "RRC", "RAL", "RAR", "DAA", "CMA", "STC", "CMC"];
        mnemonic = misc[y];
      }
    } else if (x === 1) {
      if (opcode === 0x76) {
        mnemonic = "HLT";
      } else {
        mnemonic = "MOV";
        operands = `${I8080_REGS[y]},${I8080_REGS[z]}`;
      }
    } else if (x === 2) {
      const aluMnemonics = ["ADD", "ADC", "SUB", "SBB", "ANA", "XRA", "ORA", "CMP"];
      mnemonic = aluMnemonics[y];
      operands = I8080_REGS[z];
    } else {
      // x === 3
      if (z === 0) {
        const ccNames = ["RNZ", "RZ", "RNC", "RC", "RPO", "RPE", "RP", "RM"];
        mnemonic = ccNames[y];
      } else if (z === 1) {
        if (q === 0) {
          mnemonic = "POP";
          operands = I8080_RPS_PSW[p];
        } else {
          if (p === 0) mnemonic = "RET";
          else if (p === 1) mnemonic = "RET";
          else if (p === 2) mnemonic = "PCHL";
          else mnemonic = "SPHL";
        }
      } else if (z === 2) {
        const ccNames = ["JNZ", "JZ", "JNC", "JC", "JPO", "JPE", "JP", "JM"];
        mnemonic = ccNames[y];
        operands = intelHex16(readWordVal());
      } else if (z === 3) {
        if (y === 0) { mnemonic = "JMP"; operands = intelHex16(readWordVal()); }
        // CBH. An 8080 runs it as JMP, as it runs D9H as RET and DDH, EDH and
        // FDH as CALL, which are listed so above and below: listed as a byte,
        // its address was read as two instructions and the listing fell out
        // of step with the machine. On an 8085 it is no jump.
        else if (y === 1 && !is8085) { mnemonic = "JMP"; operands = intelHex16(readWordVal()); }
        else if (y === 1) { mnemonic = "DB"; operands = intelHex8(opcode); }
        else if (y === 2) { mnemonic = "OUT"; operands = intelHex8(read()); }
        else if (y === 3) { mnemonic = "IN"; operands = intelHex8(read()); }
        else if (y === 4) mnemonic = "XTHL";
        else if (y === 5) mnemonic = "XCHG";
        else if (y === 6) mnemonic = "DI";
        else if (y === 7) mnemonic = "EI";
      } else if (z === 4) {
        const ccNames = ["CNZ", "CZ", "CNC", "CC", "CPO", "CPE", "CP", "CM"];
        mnemonic = ccNames[y];
        operands = intelHex16(readWordVal());
      } else if (z === 5) {
        if (q === 0) {
          mnemonic = "PUSH";
          operands = I8080_RPS_PSW[p];
        } else {
          mnemonic = "CALL";
          operands = intelHex16(readWordVal());
        }
      } else if (z === 6) {
        const aluImm = ["ADI", "ACI", "SUI", "SBI", "ANI", "XRI", "ORI", "CPI"];
        mnemonic = aluImm[y];
        operands = intelHex8(read());
      } else {
        mnemonic = "RST";
        operands = y.toString();
      }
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
