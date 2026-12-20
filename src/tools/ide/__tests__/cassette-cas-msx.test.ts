/**
 * An MSX tape image: the blocks of a .CAS file, played the way openMSX's
 * CasImage plays them.
 *
 * The eight bytes 1F A6 DE BA CC 13 7D 74 stand for the tone and the silence
 * before a block; they are not on the tape. The reader put them on it, as
 * the first eight bytes of every block: a machine waiting for ten D3s found
 * no file, and the Tape Converter's hex view opened with the marker. And
 * only the very first block had the long tone, where every file's header
 * block has it.
 */
import { casMsxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/cas-msx";
import { getEncodingAdapter } from "@/tools/ide/lib/tape-converter/encoding-adapters";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

const MARKER = [0x1f, 0xa6, 0xde, 0xba, 0xcc, 0x13, 0x7d, 0x74];
const ascii = (text: string) => [...text].map((ch) => ch.charCodeAt(0));
const cas = (...blocks: number[][]) => Uint8Array.from(blocks.flatMap((bytes) => [...MARKER, ...bytes]));

/** A file's header block: ten of the byte that says what kind it is, and a six-letter name. */
const fileHeader = (kind: number, name: string) => [...new Array<number>(10).fill(kind), ...ascii(name.padEnd(6))];
const BASIC = 0xd3;
const BINARY = 0xd0;
const ASCII = 0xea;
const PROGRAM = [0x07, 0x80, 0x0a, 0x00, 0x91, 0x00, 0x00, 0x00];

describe("the bytes on the tape", () => {
  const CLOCK = 3_579_545;
  const decoded = (file: Uint8Array) => [...getEncodingAdapter("msx-1200")!.decode(casMsxFormat.toTransitions(file, CLOCK), CLOCK)];

  it("are the block's own, without the marker that stood before it in the file", () => {
    const header = fileHeader(BASIC, "HELLO");

    expect(decoded(cas(header))).toEqual(header);
  });

  it("are each block's in turn on a tape of several", () => {
    const header = fileHeader(BASIC, "HELLO");

    expect(decoded(cas(header, PROGRAM))).toEqual([...header, ...PROGRAM]);
  });

  it("start at a marker wherever in the file it is, and leave out what comes before the first", () => {
    const header = fileHeader(BINARY, "GAME");
    const file = Uint8Array.from([0x00, 0x01, 0x02, ...MARKER, ...header, 0xaa, ...MARKER, ...PROGRAM]);

    expect(decoded(file)).toEqual([...header, 0xaa, ...PROGRAM]);
  });
});

describe("the tone and the silence before each block", () => {
  // A clock both tones divide: half a cycle of the 2400 Hz tone is 1000.
  const CLOCK = 4_800_000;
  const SECOND = CLOCK;
  /** What comes before each block: how long the tape is silent, and how long the tone then runs, in seconds. */
  function leaders(transitions: Transition[]): [silence: number, tone: number][] {
    const found: [number, number][] = [];
    let silence = 0;
    let run = 0;
    const close = () => {
      // A block's own ones are a few dozen half cycles at most; a leader is thousands.
      if (run >= 1000) found.push([Math.round(silence / SECOND), Math.round((run * 1000) / SECOND)]);
      run = 0;
    };
    for (let i = 0; i < transitions.length; i++) {
      const pulse = transitions[i]!.tState - (i === 0 ? 0 : transitions[i - 1]!.tState);
      if (pulse > 100_000) {
        close();
        silence = pulse - 1000;
        run = 1;
      } else if (pulse === 1000) {
        run++;
      } else {
        close();
      }
    }
    close();
    return found;
  }
  const play = (...blocks: number[][]) => leaders(casMsxFormat.toTransitions(cas(...blocks), CLOCK));
  const LONG: [number, number] = [2, 4];
  const SHORT: [number, number] = [1, 2];

  it("are long before a file's header block and short before the block that is the file", () => {
    expect(play(fileHeader(BASIC, "HELLO"), PROGRAM)).toEqual([LONG, SHORT]);
    expect(play(fileHeader(BINARY, "GAME"), PROGRAM)).toEqual([LONG, SHORT]);
  });

  it("are long again for the next file on the tape, which had the short ones", () => {
    expect(play(fileHeader(BASIC, "ONE"), PROGRAM, fileHeader(BINARY, "TWO"), PROGRAM)).toEqual([LONG, SHORT, LONG, SHORT]);
  });

  it("are short before every block of a text file, as far as the block that holds its end mark", () => {
    const text = (line: string, last = false) => [...ascii(line), ...(last ? [0x1a] : [])];

    expect(play(fileHeader(ASCII, "NOTES"), text("10 PRINT"), text("20 END"), text("", true), fileHeader(BASIC, "NEXT"), PROGRAM)).toEqual([LONG, SHORT, SHORT, SHORT, LONG, SHORT]);
  });

  it("are long before a block that belongs to no file", () => {
    expect(play(PROGRAM, PROGRAM)).toEqual([LONG, LONG]);
  });
});
