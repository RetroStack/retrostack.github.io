/**
 * A BASIC program as it is on a tape, which is not a bare program.
 *
 * The listers were handed everything the tape decoded to and looked for a
 * program at its first byte. A machine puts its own header before one, and
 * some cut it into blocks, so a tape a real machine wrote never listed:
 *
 * - A TRS-80's CSAVE writes D3 three times and one byte of name, then the
 *   program. That is the Level II ROM's own routine at 2BF5H: `LD A,0D3H`,
 *   a call that writes it, and a call to 0261H, which writes it twice more;
 *   then `LD A,(DE)` for the name. The lister stepped over one D3.
 * - An MSX's CSAVE writes a header block of D3 ten times and six bytes of
 *   name, then the program in a block of its own.
 * - A BBC Micro cuts a file into blocks of up to 256 bytes, each behind a
 *   header: 2AH, the name and a zero, the load and execution addresses, the
 *   block's number and length, a flag, four spare bytes and a CRC; the
 *   data's own CRC follows it.
 */
import { tokenize } from "@/tools/ide/lib/core/basic/tokenizer";
import { trs80Level2Dialect } from "@/tools/ide/lib/core/basic/dialects/trs80-level2";
import { bbcTapeFile, detectAndDetokenize } from "@/tools/ide/lib/tape-converter/basic-detokenizers";
import { decodeTape, detectAndParse, getImpliedEncoding } from "@/tools/ide/lib/tape-converter/convert";

const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));
const u16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const u32 = (value: number) => [...u16(value), ...u16(value >>> 16)];

/** A tape file opened as the Tape Converter opens one: what it decodes to, and the listing it finds there. */
function listed(file: number[], name: string) {
  const parsed = detectAndParse(new Uint8Array(file), name);
  if ("error" in parsed) throw new Error(parsed.error);
  const encoding = getImpliedEncoding(parsed.formatId)!;
  const decoded = decodeTape(parsed.transitions, encoding, parsed.clockHz);
  if ("error" in decoded) throw new Error(decoded.error);
  return { format: parsed.formatId, encoding, listing: detectAndDetokenize(decoded.bytes, encoding) };
}

describe("a TRS-80 program as CSAVE writes it", () => {
  const SOURCE = ['10 PRINT "HI"', "20 GOTO 10"];
  /** What the ROM stores for it, which is what it writes: basic-tokenizer-level2-rom.test.ts. */
  const program = [...tokenize(SOURCE.join("\n"), trs80Level2Dialect).binary];
  const csave = [0xd3, 0xd3, 0xd3, ...ascii("A"), ...program];
  const LISTING = { name: "TRS-80 Level II BASIC", listing: SOURCE.join("\n") };

  it("is listed from behind its three D3s and its name", () => {
    expect(detectAndDetokenize(new Uint8Array(csave), "trs80-cas")).toEqual(LISTING);
  });

  it("is listed from a .cas of it: the leader, the sync byte, and what CSAVE wrote", () => {
    const tape = listed([...new Array<number>(255).fill(0x00), 0xa5, ...csave], "prog.cas");

    expect(tape).toEqual({ format: "cas-trs80", encoding: "trs80-cas", listing: LISTING });
  });

  it("is listed whatever its name is, a D3 not among them being told from a fourth", () => {
    expect(detectAndDetokenize(new Uint8Array([0xd3, 0xd3, 0xd3, 0x00, ...program]), "trs80-cas")).toEqual(LISTING);
    expect(detectAndDetokenize(new Uint8Array([0xd3, 0xd3, 0xd3, ...ascii("Z"), ...program]), "trs80-cas")).toEqual(LISTING);
  });

  it("is still listed behind one D3, as a file that is the program alone has it", () => {
    expect(detectAndDetokenize(new Uint8Array([0xd3, ...program]), "trs80-cas")).toEqual(LISTING);
  });

  it("is not taken for another machine's program", () => {
    // It was Applesoft's, which asks for no mark of its own, once the TRS-80's lister had declined it.
    expect(detectAndDetokenize(new Uint8Array(csave), null)?.name).toBe("TRS-80 Level II BASIC");
  });
});

describe("an MSX program as CSAVE writes it", () => {
  /** 10 PRINT "A", then 20 END, at 8001H where an MSX keeps a program. */
  const lines: [number, number[]][] = [
    [10, [0x91, 0x20, 0x22, 0x41, 0x22]],
    [20, [0x81]],
  ];
  const program: number[] = [];
  for (const [number, body] of lines) {
    const next = 0x8001 + program.length + 4 + body.length + 1;
    program.push(...u16(next), ...u16(number), ...body, 0x00);
  }
  program.push(0x00, 0x00);
  /** The header block, and the program with the seven zeros that end its block. */
  const headerBlock = [...new Array<number>(10).fill(0xd3), ...ascii("PROG  ")];
  const dataBlock = [...program, ...new Array<number>(7).fill(0x00)];
  const LISTING = { name: "MSX BASIC", listing: '10 PRINT "A"\n20 END' };

  it("is listed from behind its header block: ten D3s and six bytes of name", () => {
    expect(detectAndDetokenize(new Uint8Array([...headerBlock, ...dataBlock]), "msx-1200")).toEqual(LISTING);
  });

  it("is listed from a .cas of it, where each block is behind the file's marker", () => {
    const MARKER = [0x1f, 0xa6, 0xde, 0xba, 0xcc, 0x13, 0x7d, 0x74];

    expect(listed([...MARKER, ...headerBlock, ...MARKER, ...dataBlock], "prog.cas")).toEqual({ format: "cas-msx", encoding: "msx-1200", listing: LISTING });
  });

  it("is still listed behind one D3, and from its first line", () => {
    expect(detectAndDetokenize(new Uint8Array([0xd3, ...program]), "msx-1200")).toEqual(LISTING);
    expect(detectAndDetokenize(new Uint8Array(program), "msx-1200")).toEqual(LISTING);
  });
});

describe("a BBC BASIC program as the machine's tape filing system writes it", () => {
  /** The filing system's CRC, as the Advanced User Guide gives it: the high byte, bit by bit, with 0810H. */
  function crc(bytes: number[]): number[] {
    let hl = 0;
    for (const byte of bytes) {
      hl ^= byte << 8;
      for (let bit = 0; bit < 8; bit++) {
        let carry = 0;
        if (hl & 0x8000) {
          hl ^= 0x0810;
          carry = 1;
        }
        hl = ((hl << 1) | carry) & 0xffff;
      }
    }
    return [hl >> 8, hl & 0xff];
  }
  /** One block as it is on the tape: 2AH, the header and its CRC, the data and its CRC. */
  function block(name: string, number: number, data: number[], last: boolean): number[] {
    const header = [...ascii(name), 0x00, ...u32(0xffff0e00), ...u32(0xffff8023), ...u16(number), ...u16(data.length), last ? 0x80 : 0x00, ...u32(0)];
    return [0x2a, ...header, ...crc(header), ...data, ...(data.length > 0 ? crc(data) : [])];
  }
  const line = (number: number, body: number[]) => [0x0d, number >> 8, number & 0xff, body.length + 4, ...body];
  /** Thirty lines of 10 bytes and the end mark: more than one block's worth. */
  const program = [...Array.from({ length: 30 }, (_, n) => line((n + 1) * 10, [0xf1, ...ascii(` "L${String(n).padStart(2, "0")}"`)])).flat(), 0x0d, 0xff];
  const LISTING = { name: "BBC BASIC", listing: Array.from({ length: 30 }, (_, n) => `${(n + 1) * 10} PRINT "L${String(n).padStart(2, "0")}"`).join("\n") };
  const blocks = [...block("PROG", 0, program.slice(0, 256), false), ...block("PROG", 1, program.slice(256), true)];

  it("is more than a block long here, or the test proves little", () => {
    expect(program.length).toBeGreaterThan(256);
  });

  it("is listed from its blocks, joined without their headers and CRCs", () => {
    expect(detectAndDetokenize(new Uint8Array(blocks), "bbc-micro")).toEqual(LISTING);
  });

  it("is listed from a UEF of it: a carrier tone and a chunk of data for each block", () => {
    const chunk = (id: number, bytes: number[]) => [...u16(id), ...u32(bytes.length), ...bytes];
    const carrier = chunk(0x0110, u16(1500));
    const uef = [...ascii("UEF File!"), 0x00, 10, 0, carrier, chunk(0x0100, block("PROG", 0, program.slice(0, 256), false)), carrier, chunk(0x0100, block("PROG", 1, program.slice(256), true)), carrier].flat();

    expect(listed(uef, "prog.uef")).toEqual({ format: "uef", encoding: "bbc-micro", listing: LISTING });
  });

  it("is the first file's alone where the tape has another after it", () => {
    const other = block("NEXT", 0, [...line(10, [0xe0]), 0x0d, 0xff], true);

    expect(detectAndDetokenize(new Uint8Array([...blocks, ...other]), "bbc-micro")).toEqual(LISTING);
  });

  it("is found behind bytes that are no block, such as the one a tape opens with", () => {
    expect(detectAndDetokenize(new Uint8Array([0xdc, 0x2a, 0x00, ...blocks]), "bbc-micro")).toEqual(LISTING);
  });

  it("is still listed where it is the program alone", () => {
    expect(detectAndDetokenize(new Uint8Array(program), "bbc-micro")).toEqual(LISTING);
  });

  it("is not looked for behind a header whose CRC does not hold: that is not a header", () => {
    const damaged = [...blocks];
    damaged[3] ^= 0x01; // a letter of the first block's name

    // The first block is no block. The second is, and its data is all the file there is: the tail of the program.
    expect([...bbcTapeFile(new Uint8Array(damaged))!]).toEqual(program.slice(256));
    expect(bbcTapeFile(new Uint8Array(program))).toBeNull();
  });

  it("is given as far as the tape goes where its last block is cut short", () => {
    const short = blocks.slice(0, blocks.length - 20);

    expect([...bbcTapeFile(new Uint8Array(short))!]).toEqual(program.slice(0, program.length - 18));
  });
});
