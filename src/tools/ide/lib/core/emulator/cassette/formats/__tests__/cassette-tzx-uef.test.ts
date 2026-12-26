/**
 * What a TZX and a UEF say about how the tape is to be played, beyond the
 * bytes on it: TZX's loops, and UEF's framing and data encoding chunks.
 *
 * Both readers stepped over these. A looped block played once; a jump or a
 * call was not followed; a UEF's parity was never sent, because the chunk
 * gives it as the letter N, E or O and the reader looked for 0, 1 and 2; and
 * a block the reader cannot read was left out of the tape without a word.
 *
 * TZX as the v1.20 specification has it; UEF as the 0.10 draft does. The
 * images are built from those, a field at a time.
 */
import { tzxFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/tzx";
import { uefFormat } from "@/tools/ide/lib/core/emulator/cassette/formats/uef";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import { zlibSync } from "fflate";

const u16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const u24 = (value: number) => [...u16(value), (value >> 16) & 0xff];
const u32 = (value: number) => [...u16(value), ...u16(value >>> 16)];

/** The time between each transition and the one before it; the first from the start of the tape. */
const pulses = (transitions: Transition[]) => transitions.map((t, i) => t.tState - (i === 0 ? 0 : transitions[i - 1]!.tState));

describe("TZX", () => {
  /** The format's own clock, so a pulse is as long as the file says. */
  const CLOCK = 3_500_000;
  const tzx = (...blocks: number[][]) => Uint8Array.from([...new TextEncoder().encode("ZXTape!"), 0x1a, 1, 20, ...blocks.flat()]);
  const play = (...blocks: number[][]) => pulses(tzxFormat.toTransitions(tzx(...blocks), CLOCK));

  /** ID 12, a pure tone: `count` pulses of `length` T-states. */
  const tone = (length: number, count: number) => [0x12, ...u16(length), ...u16(count)];
  const loopStart = (repetitions: number) => [0x24, ...u16(repetitions)];
  const LOOP_END = [0x25];

  describe("a loop", () => {
    it("plays the blocks between its start and its end as many times as it says", () => {
      // It was stepped over: the blocks played once.
      expect(play(loopStart(3), tone(1000, 2), LOOP_END)).toEqual([1000, 1000, 1000, 1000, 1000, 1000]);
    });

    it("repeats a group of blocks in order, and goes on with what follows", () => {
      expect(play(tone(500, 1), loopStart(2), tone(1000, 1), tone(2000, 1), LOOP_END, tone(700, 1))).toEqual([500, 1000, 2000, 1000, 2000, 700]);
    });

    it("plays once what is asked for once, or no times", () => {
      expect(play(loopStart(1), tone(1000, 2), LOOP_END)).toEqual([1000, 1000]);
      expect(play(loopStart(0), tone(1000, 2), LOOP_END)).toEqual([1000, 1000]);
    });

    it("ignores an end that no start goes with", () => {
      expect(play(tone(1000, 1), LOOP_END, tone(2000, 1))).toEqual([1000, 2000]);
    });

    it("is stopped by the tape's length like anything else, however many times it asks for", () => {
      // Four bytes for the loop and five for the tone: 65,535 times 65,535 pulses of 65,535 T-states.
      expect(() => play(loopStart(0xffff), tone(0xffff, 0xffff), LOOP_END)).toThrow();
    });
  });

  describe("a set signal level block", () => {
    // ID 2B: "sets the current signal level to the specified value". The
    // level was noted and no edge was written, so the next pulse's edge went
    // to the level the line already had: that pulse was gone, and what
    // followed played upside down.
    const setLevel = (high: boolean) => [0x2b, ...u32(1), high ? 1 : 0];
    const edges = (...blocks: number[][]) => tzxFormat.toTransitions(tzx(...blocks), CLOCK).map((t) => `${t.tState}${t.level ? "↑" : "↓"}`);

    it("moves the line at once when it is at the other level", () => {
      // Two pulses leave the line low. Set high, it rises there and the next pulse ends in a fall.
      expect(edges(tone(1000, 2), setLevel(true), tone(500, 2))).toEqual(["1000↑", "2000↓", "2000↑", "2500↓", "3000↑"]);
    });

    it("moves nothing when the line is already there", () => {
      expect(edges(tone(1000, 2), setLevel(false), tone(500, 2))).toEqual(["1000↑", "2000↓", "2500↑", "3000↓"]);
    });

    it("sets the level a tape begins at", () => {
      expect(edges(setLevel(true), tone(500, 2))).toEqual(["0↑", "500↓", "1000↑"]);
    });
  });

  describe("a block of an older version that says its length its own way", () => {
    // Any block the reader does not know was stepped over by four bytes of
    // length after its ID, which is the rule for blocks added since 1.10.
    // These two are older and have none: the reader took their first bytes
    // for a length and lost the rest of the tape.
    it("steps over an emulation info block, which is eight bytes", () => {
      expect(play(tone(1000, 2), [0x34, 0x01, 0x00, 0x00, 0x32, 0x00, 0, 0, 0], tone(500, 2))).toEqual([1000, 1000, 500, 500]);
    });

    it("steps over a snapshot block, which has a type and three bytes of length", () => {
      expect(play(tone(1000, 2), [0x40, 0x00, ...u24(5), 1, 2, 3, 4, 5], tone(500, 2))).toEqual([1000, 1000, 500, 500]);
    });
  });

  describe("a CSW recording block", () => {
    /** ID 18: a pause, a sample rate, how the pulses are packed, how many there are, and the pulses. */
    const csw = (compression: number, sampleRate: number, pulseCount: number, stored: number[]) => [
      0x18,
      ...u32(10 + stored.length),
      ...u16(0),
      ...u24(sampleRate),
      compression,
      ...u32(pulseCount),
      ...stored,
    ];
    // Pulses of 10, 20 and 300 samples and one of 5: the long one is a zero and four bytes.
    const RLE = [10, 20, 0, ...u32(300), 5];

    it("reads one that is plain RLE", () => {
      // 35,000 samples a second: 100 T-states a sample.
      expect(play(csw(0x01, 35000, 4, RLE))).toEqual([1000, 2000, 30000, 500]);
    });

    it("reads one packed with Z-RLE, which is the same pulses in a zlib stream", () => {
      // It was refused by name: the tape could not be played at all.
      const packed = [...zlibSync(Uint8Array.from(RLE))];

      expect(play(csw(0x02, 35000, 4, packed))).toEqual(play(csw(0x01, 35000, 4, RLE)));
      expect(play(tone(700, 1), csw(0x02, 35000, 4, packed), tone(900, 1))).toEqual([700, 1000, 2000, 30000, 500, 900]);
    });

    it("says so when the Z-RLE does not unpack, and does not play the tape with a hole in it", () => {
      expect(() => play(csw(0x02, 35000, 2, [0x78, 0x9c, 1, 2, 3]))).toThrow("TZX block 18 (CSW recording) is packed with Z-RLE that does not unpack, so this tape cannot be played.");
    });

    it("refuses a way of packing the format does not define", () => {
      expect(() => play(csw(0x03, 35000, 2, [10, 20]))).toThrow("TZX block 18 (CSW recording) has compression type 3, which the format does not define.");
    });

    it("refuses a sample rate of nothing, which made every pulse endless", () => {
      expect(() => play(csw(0x01, 0, 2, [10, 20]))).toThrow("TZX block 18 (CSW recording) gives a sample rate of 0.");
    });
  });

  /*
   * ID 19 describes a block by tables: an alphabet of symbols, each a row of
   * pulses, and a stream that names symbols. A pilot and sync stream gives
   * each symbol with a count of repeats; a data stream packs symbol numbers
   * into as few bits as the alphabet needs. The reader refused the block by
   * name, so no tape that used one could be played.
   */
  describe("a generalized data block", () => {
    interface Sym {
      /** How the symbol's first pulse begins: 0 with an edge, 1 with none, 2 low, 3 high. */
      polarity?: number;
      pulses: number[];
    }
    const widest = (symbols: Sym[]) => Math.max(...symbols.map((symbol) => symbol.pulses.length));
    /** An alphabet: for each symbol a flags byte and as many pulse lengths as the widest has, short ones ended by a zero. */
    const alphabet = (symbols: Sym[]) =>
      symbols.flatMap((symbol) => [symbol.polarity ?? 0, ...Array.from({ length: widest(symbols) }, (_, n) => u16(symbol.pulses[n] ?? 0)).flat()]);
    /** Symbol numbers packed from the top bit down, in as many bits each as the alphabet needs. */
    function packed(stream: number[], alphabetSize: number) {
      const bits = Math.ceil(Math.log2(alphabetSize));
      const bytes = new Array<number>(Math.ceil((bits * stream.length) / 8)).fill(0);
      stream.forEach((symbol, n) => {
        for (let bit = 0; bit < bits; bit++) {
          const at = n * bits + bit;
          if ((symbol >> (bits - 1 - bit)) & 1) bytes[at >> 3]! |= 0x80 >> (at & 7);
        }
      });
      return bytes;
    }
    function generalized(parts: { pause?: number; pilot?: { symbols: Sym[]; stream: [symbol: number, repeats: number][] }; data?: { symbols: Sym[]; stream: number[] } }) {
      const { pause = 0, pilot, data } = parts;
      const body = [
        ...u16(pause),
        ...u32(pilot?.stream.length ?? 0),
        pilot ? widest(pilot.symbols) : 0,
        (pilot?.symbols.length ?? 0) & 0xff,
        ...u32(data?.stream.length ?? 0),
        data ? widest(data.symbols) : 0,
        (data?.symbols.length ?? 0) & 0xff,
        ...(pilot ? [...alphabet(pilot.symbols), ...pilot.stream.flatMap(([symbol, repeats]) => [symbol, ...u16(repeats)])] : []),
        ...(data ? [...alphabet(data.symbols), ...packed(data.stream, data.symbols.length)] : []),
      ];
      return [0x19, ...u32(body.length), ...body];
    }
    const edges = (...blocks: number[][]) => tzxFormat.toTransitions(tzx(...blocks), CLOCK).map((t) => `${t.tState}${t.level ? "↑" : "↓"}`);

    it("plays its pilot and sync from the table: each symbol's pulses, as many times as the stream says", () => {
      const pilot = { symbols: [{ pulses: [2168] }, { pulses: [667, 735] }], stream: [[0, 3], [1, 1]] as [number, number][] };

      expect(play(generalized({ pilot }))).toEqual([2168, 2168, 2168, 667, 735]);
    });

    it("plays its data from the table: one bit a symbol where the alphabet has two", () => {
      const data = { symbols: [{ pulses: [855, 855] }, { pulses: [1710, 1710] }], stream: [1, 0, 1] };

      expect(play(generalized({ data }))).toEqual([1710, 1710, 855, 855, 1710, 1710]);
    });

    it("plays a block that says what a turbo data block says exactly as that block plays", () => {
      // The ROM loader's own shape: a pilot tone, two sync pulses, and two pulses a bit, from the top bit down.
      const bytes = [0xa5, 0x3c];
      const turbo = [0x11, ...u16(2168), ...u16(667), ...u16(735), ...u16(855), ...u16(1710), ...u16(5), 8, ...u16(0), ...u24(bytes.length), ...bytes];
      const bitsOf = bytes.flatMap((byte) => Array.from({ length: 8 }, (_, bit) => (byte >> (7 - bit)) & 1));
      const same = generalized({
        pilot: { symbols: [{ pulses: [2168] }, { pulses: [667, 735] }], stream: [[0, 5], [1, 1]] },
        data: { symbols: [{ pulses: [855, 855] }, { pulses: [1710, 1710] }], stream: bitsOf },
      });

      expect(tzxFormat.toTransitions(tzx(same), CLOCK)).toEqual(tzxFormat.toTransitions(tzx(turbo), CLOCK));
    });

    it("reads a symbol's number from as many bits as the alphabet needs, the top bit first", () => {
      const four = [{ pulses: [100] }, { pulses: [200] }, { pulses: [300] }, { pulses: [400] }];
      expect(play(generalized({ data: { symbols: four, stream: [3, 0, 2, 1, 1] } }))).toEqual([400, 100, 300, 200, 200]);

      // Three symbols need two bits as four do.
      expect(play(generalized({ data: { symbols: four.slice(0, 3), stream: [2, 1, 0] } }))).toEqual([300, 200, 100]);
    });

    it("takes an alphabet size of 0 for 256 symbols, a byte each", () => {
      const symbols = Array.from({ length: 256 }, (_, n) => ({ pulses: [10 + n] }));

      expect(play(generalized({ data: { symbols, stream: [0, 255, 7] } }))).toEqual([10, 265, 17]);
    });

    it("ends a symbol at a pulse of no length, where it has fewer pulses than the widest", () => {
      const symbols = [{ pulses: [500] }, { pulses: [100, 200, 300] }];

      expect(play(generalized({ data: { symbols, stream: [0, 1, 0] } }))).toEqual([500, 100, 200, 300, 500]);
    });

    it("begins a symbol as its flags say: with an edge, with none, low, or high", () => {
      const symbol = (polarity: number) => ({ pilot: { symbols: [{ polarity, pulses: [300, 200] }], stream: [[0, 1]] as [number, number][] } });

      // A tape begins low. With an edge, as every other block's pulses are.
      expect(edges(generalized(symbol(0)))).toEqual(["300↑", "500↓"]);
      // With none: the first pulse lengthens what went before, and the second ends in the edge.
      expect(edges(tone(1000, 1), generalized(symbol(1)))).toEqual(["1000↑", "1500↓"]);
      // Low, on a line that is low: no edge. On one that is high: an edge.
      expect(edges(generalized(symbol(2)))).toEqual(["500↑"]);
      expect(edges(tone(1000, 1), generalized(symbol(2)))).toEqual(["1000↑", "1300↓", "1500↑"]);
      // High, likewise.
      expect(edges(generalized(symbol(3)))).toEqual(["300↑", "500↓"]);
      expect(edges(tone(1000, 1), generalized(symbol(3)))).toEqual(["1000↑", "1500↓"]);
    });

    it("waits out its pause before what follows", () => {
      // A millisecond is 3,500 T-states.
      const data = { symbols: [{ pulses: [855] }], stream: [0] };

      expect(play(generalized({ pause: 1, data }), tone(1000, 1))).toEqual([855, 3500 + 1000]);
    });

    it("is refused, by name, when it says it holds more than it does", () => {
      const whole = generalized({ data: { symbols: [{ pulses: [855] }, { pulses: [1710] }], stream: [0, 1, 1, 0] } });
      // The same block claiming four thousand symbols of data.
      const claims = [...whole];
      claims.splice(1 + 4 + 2 + 4 + 2, 4, ...u32(4000));

      expect(() => play(claims)).toThrow("TZX block 19 (generalized data) says it holds more than it does, so this tape cannot be played.");
    });

    it("is refused when its stream names a symbol its alphabet does not have", () => {
      const three = [{ pulses: [100] }, { pulses: [200] }, { pulses: [300] }];

      expect(() => play(generalized({ data: { symbols: three, stream: [3] } }))).toThrow("TZX block 19 (generalized data) names a symbol its alphabet does not have, so this tape cannot be played.");
      expect(() => play(generalized({ pilot: { symbols: three, stream: [[7, 1]] } }))).toThrow("names a symbol its alphabet does not have");
    });

    it("is stopped before it is played, however many symbols of nothing it asks for", () => {
      // One symbol in the alphabet takes no bits to name: four thousand million of them fit in no bytes at all.
      const endless = generalized({ data: { symbols: [{ polarity: 1, pulses: [1] }], stream: [0] } });
      endless.splice(1 + 4 + 2 + 4 + 2, 4, ...u32(0xffffffff));

      expect(() => play(endless)).toThrow("This TZX asks for more than any tape holds, so it cannot be played.");
    });

    it("is stopped by the tape's length while it plays, not after: a few bytes can name hours of pulses", () => {
      // Twenty million symbols, named in no bytes, of 255 pulses each. The count alone passed; the
      // length of the tape was looked at after the block, by when it was thousands of millions of edges.
      const long = generalized({ data: { symbols: [{ pulses: new Array<number>(255).fill(0xffff) }], stream: [0] } });
      long.splice(1 + 4 + 2 + 4 + 2, 4, ...u32(20_000_000));
      const made: number[] = [];

      expect(() => made.push(tzxFormat.toTransitions(tzx(long), CLOCK).length)).toThrow("The tape is longer than");
      expect(made).toEqual([]);
    });

    it("is stopped the same way in its pilot, where one entry repeats a symbol 65,535 times", () => {
      const symbols = [{ pulses: new Array<number>(255).fill(0xffff) }];

      expect(() => play(generalized({ pilot: { symbols, stream: [[0, 0xffff], [0, 0xffff]] } }))).toThrow("The tape is longer than");
    });
  });

  /*
   * A tape may be made to cost far more to read than it is long: by blocks
   * that make no signal and take no time, played round and round. The
   * tape's length and its count of edges do not see those. What reading
   * costs is counted over the whole tape, and a file of more blocks than
   * any tape has is not indexed.
   */
  describe("a tape made to cost more than it plays", () => {
    it("is stopped by what reading it costs, added up over every block and every time round", () => {
      // An empty Z-RLE recording: nothing to play, and a stream to unpack each time it is come to.
      const empty = [...zlibSync(new Uint8Array(0))];
      const recording = [0x18, ...u32(10 + empty.length), ...u16(0), ...u24(44100), 0x02, ...u32(0), ...empty];

      // A few times round is a tape.
      expect(play(loopStart(50), recording, LOOP_END, tone(1000, 1))).toEqual([1000]);
      expect(() => play(loopStart(0xffff), recording, LOOP_END, tone(1000, 1))).toThrow("This TZX asks for more than any tape holds, so it cannot be played.");
    });

    /*
     * Two things that are read and play nothing were read for free. Each is
     * shown beside an unpacking, whose cost is known: 9,500 times round an
     * empty recording alone is within what a tape may cost, and is not with
     * either of these added to each round.
     */
    const empty = [...zlibSync(new Uint8Array(0))];
    const emptyRecording = [0x18, ...u32(10 + empty.length), ...u16(0), ...u24(44100), 0x02, ...u32(0), ...empty];

    it("counts the entries of a pilot stream that repeat their symbol no times", () => {
      // ID 19: six thousand entries, each a symbol sent no times. Nothing is played, and each is read.
      const body = [...u16(0), ...u32(6000), 1, 1, ...u32(0), 0, 0, 0, ...u16(100), ...new Array<number>(6000 * 3).fill(0)];
      const nothing = [0x19, ...u32(body.length), ...body];

      expect(play(loopStart(9500), emptyRecording, LOOP_END, tone(1000, 1))).toEqual([1000]);
      expect(play(nothing, tone(1000, 1))).toEqual([1000]);
      expect(() => play(loopStart(9500), emptyRecording, nothing, LOOP_END)).toThrow("This TZX asks for more than any tape holds, so it cannot be played.");
    });

    it("counts the packed bytes of a Z-RLE recording, which are read whatever they unpack to", () => {
      // A zlib stream of two thousand stored blocks of no bytes: ten kilobytes to read, and nothing in them.
      const stored = (last: boolean) => [last ? 1 : 0, 0x00, 0x00, 0xff, 0xff];
      const hollow = [0x78, 0x01, ...Array.from({ length: 2000 }, (_, n) => stored(n === 1999)).flat(), 0, 0, 0, 1];
      const recording = [0x18, ...u32(10 + hollow.length), ...u16(0), ...u24(44100), 0x02, ...u32(0), ...hollow];

      expect(play(recording, tone(1000, 1))).toEqual([1000]);
      expect(() => play(loopStart(9500), recording, LOOP_END)).toThrow("This TZX asks for more than any tape holds, so it cannot be played.");
    });

    it("refuses a direct recording whose samples have no length, which made every edge of it fall at once", () => {
      const recording = [0x15, ...u16(0), ...u16(0), 8, ...u24(2), 0xaa, 0xaa];

      expect(() => play(recording)).toThrow("TZX block 15 (direct recording) gives a sample length of 0.");
    });

    it("is not indexed past a million blocks, which no tape has", () => {
      // A megabyte of group ends: a block each, of one byte.
      const blocks = new Uint8Array(10 + 1_000_001).fill(0x22);
      blocks.set([...new TextEncoder().encode("ZXTape!"), 0x1a, 1, 20]);

      expect(() => tzxFormat.toTransitions(blocks, CLOCK)).toThrow("This TZX holds more than 1,000,000 blocks, which no tape does.");
    });
  });

  /*
   * A TZX can say in what order its blocks are played: a jump to another
   * block, and a call that plays sequences elsewhere on the tape and comes
   * back. Both were stepped over, so such a tape played straight through,
   * in the order of the file.
   */
  describe("a jump", () => {
    /** ID 23: how many blocks on, or back, to go. Every block counts, with signal or without. */
    const jump = (by: number) => [0x23, ...u16(by & 0xffff)];
    const TEXT = [0x30, 2, 0x48, 0x49];

    it("goes on with the block it names: one on is the next, two on skips one", () => {
      expect(play(tone(1000, 1), jump(1), tone(2000, 1), tone(3000, 1))).toEqual([1000, 2000, 3000]);
      expect(play(tone(1000, 1), jump(2), tone(2000, 1), tone(3000, 1))).toEqual([1000, 3000]);
    });

    it("counts every block, those that hold no signal too", () => {
      expect(play(jump(3), TEXT, tone(2000, 1), tone(3000, 1))).toEqual([3000]);
    });

    it("goes back as well as on", () => {
      // On to the last block, which goes back to the tone; the jump after the tone leaves the tape.
      expect(play(jump(3), tone(1000, 1), jump(2), jump(-2))).toEqual([1000]);
    });

    it("that goes round without end is stopped: by the tape's length where the round holds signal", () => {
      expect(() => play(tone(0xffff, 0xffff), jump(-1))).toThrow("The tape is longer than");
    });

    it("that goes round without end is stopped: by a count of blocks where it holds none", () => {
      expect(() => play(jump(0))).toThrow("This TZX's jumps and loops go round without the tape ending, so it cannot be played.");
      expect(() => play(TEXT, jump(-1))).toThrow("go round without the tape ending");
    });

    it("to a block the tape does not have ends the tape there, and says so", () => {
      const warnings: string[] = [];

      expect(pulses(tzxFormat.toTransitions(tzx(tone(1000, 1), jump(-5), tone(2000, 1)), CLOCK, warnings))).toEqual([1000]);
      expect(warnings).toEqual(["A jump in this TZX leads to a block the tape does not have; the tape ends there."]);
      expect(play(tone(1000, 1), jump(9), tone(2000, 1))).toEqual([1000]);
    });
  });

  describe("a call sequence", () => {
    const jump = (by: number) => [0x23, ...u16(by & 0xffff)];
    /** ID 26: the blocks to call, each as a count of blocks from this one. */
    const call = (...to: number[]) => [0x26, ...u16(to.length), ...to.flatMap((by) => u16(by & 0xffff))];
    const RETURN = [0x27];

    it("plays each sequence it names up to its return, in order, and goes on with the block after the call", () => {
      const tape = [call(3, 5), tone(9000, 1), jump(5), tone(1000, 1), RETURN, tone(2000, 1), RETURN];

      expect(play(...tape)).toEqual([1000, 2000, 9000]);
    });

    it("can call the same sequence more than once", () => {
      expect(play(call(2, 2), jump(3), tone(1000, 2), RETURN)).toEqual([1000, 1000, 1000, 1000]);
    });

    it("can be made from inside a loop", () => {
      expect(play(loopStart(2), call(3), LOOP_END, jump(3), tone(1000, 1), RETURN)).toEqual([1000, 1000]);
    });

    it("that names no sequence does nothing", () => {
      expect(play(call(), tone(1000, 1))).toEqual([1000]);
    });

    it("leaves a return that no call goes with alone", () => {
      expect(play(tone(1000, 1), RETURN, tone(2000, 1))).toEqual([1000, 2000]);
    });

    it("made from inside a called sequence, which the format does not allow, is passed over and said", () => {
      const warnings: string[] = [];
      const tape = tzx(call(2), jump(5), tone(1000, 1), call(2), RETURN, tone(7000, 1), RETURN);

      expect(pulses(tzxFormat.toTransitions(tape, CLOCK, warnings))).toEqual([1000]);
      expect(warnings).toEqual(["A call in this TZX is made from inside a called sequence, which the format does not allow; it is passed over."]);
    });
  });

  /*
   * What the reader leaves out of the tape, or cannot act on, it says: to
   * whoever asked, through the list they hand it. A block it did not know was
   * stepped over without a word, signal and all.
   */
  describe("what it cannot play as the tape asks", () => {
    const told = (...blocks: number[][]) => {
      const warnings: string[] = [];
      const played = pulses(tzxFormat.toTransitions(tzx(...blocks), CLOCK, warnings));
      return { played, warnings };
    };

    it("says nothing of a tape it plays whole, text and all", () => {
      const archive = [0x32, ...u16(4), 1, 0x00, 1, 0x41];

      expect(told([0x30, 2, 0x48, 0x49], archive, [0x21, 1, 0x41], tone(1000, 2), [0x22])).toEqual({ played: [1000, 1000], warnings: [] });
    });

    it("says a block it does not know was left out, by its number", () => {
      const unknown = [0x4b, ...u32(3), 1, 2, 3];

      expect(told(tone(1000, 1), unknown, tone(2000, 1))).toEqual({
        played: [1000, 2000],
        warnings: ["TZX block 4B is not one this reader plays, so the tape is played without it."],
      });
    });

    it("says a choice of blocks is not offered: the tape is played straight through", () => {
      // ID 28: two selections, each a block to go to and a line of text.
      const select = [0x28, ...u16(1 + 2 * 4), 2, ...u16(1), 1, 0x41, ...u16(2), 1, 0x42];

      expect(told(select, tone(1000, 1), tone(2000, 1))).toEqual({
        played: [1000, 2000],
        warnings: ["TZX block 28 (select block) offers a choice of what to load, which is not offered here: the tape is played straight through."],
      });
    });

    it("says the tape asked to be stopped, and plays on", () => {
      // ID 20 with a pause of nothing, and ID 2A, are both the tape asking to be stopped.
      const STOP = [0x20, ...u16(0)];
      const STOP_48K = [0x2a, ...u32(0)];
      const said = ["This TZX asks for the tape to be stopped part way, for what follows to be loaded later. It is played on without a stop."];

      expect(told(tone(1000, 1), STOP, tone(2000, 1))).toEqual({ played: [1000, 2000], warnings: said });
      expect(told(tone(1000, 1), STOP_48K, tone(2000, 1))).toEqual({ played: [1000, 2000], warnings: said });
    });

    it("says each thing once, however often the tape comes to it", () => {
      const unknown = [0x4b, ...u32(1), 9];

      expect(told(loopStart(5), unknown, tone(1000, 1), LOOP_END).warnings).toHaveLength(1);
    });

    it("needs no list to be handed: the tape is played the same without one", () => {
      expect(play(tone(1000, 1), [0x4b, ...u32(1), 9], tone(2000, 1))).toEqual([1000, 2000]);
    });
  });
});

describe("UEF", () => {
  /** A clock the tones divide evenly: half a cycle of 1200 Hz is 1000, of 2400 Hz 500. */
  const CLOCK = 2_400_000;
  const uef = (...chunks: number[][]) => Uint8Array.from([...new TextEncoder().encode("UEF File!"), 0x00, 10, 0, ...chunks.flat()]);
  const chunk = (id: number, ...body: number[]) => [...u16(id), ...u32(body.length), ...body];
  const play = (...chunks: number[][]) => pulses(uefFormat.toTransitions(uef(...chunks), CLOCK));

  /**
   * The bits on the tape, read back from its pulses as the encoding lays them
   * down: a 0 is `scale` cycles at the base frequency, a 1 twice as many at
   * twice the frequency. Anything else is shown as its pulse lengths.
   */
  function bits(played: number[], scale = 1): string {
    let out = "";
    for (let at = 0; at < played.length; ) {
      const long = played.slice(at, at + 2 * scale);
      const short = played.slice(at, at + 4 * scale);
      if (long.length === 2 * scale && long.every((pulse) => pulse === 1000)) {
        out += "0";
        at += 2 * scale;
      } else if (short.length === 4 * scale && short.every((pulse) => pulse === 500)) {
        out += "1";
        at += 4 * scale;
      } else {
        out += `[${played.slice(at).join(",")}]`;
        break;
      }
    }
    return out;
  }

  /** Chunk 0104: data bits, the parity letter, the stop bit count, then a packet a byte. */
  const defined = (dataBits: number, parity: string | number, stop: number, ...bytes: number[]) =>
    chunk(0x0104, dataBits, typeof parity === "string" ? parity.charCodeAt(0) : parity, stop & 0xff, ...bytes);

  describe("an explicit tape data block", () => {
    // Chunk 0102: "there are no implicit start/stop bits", "the least
    // significant bit of any byte is the first bit on the tape", and "only
    // the first (chunk length * 8) - (value of first byte) bits are used"
    // (the UEF specification, fetched). The chunk was stepped over, and the
    // tape played without what it held.
    it("sends its bits as they are, with nothing round a byte", () => {
      // Two data bytes after the count: sixteen bits, so the count is 8 of the chunk's 24.
      expect(bits(play(chunk(0x0102, 8, 0x01, 0xf0)))).toBe("10000000" + "00001111");
    });

    it("leaves off the bits its first byte says are not used", () => {
      // Twelve of the sixteen: the count is 24 - 12.
      expect(bits(play(chunk(0x0102, 12, 0x01, 0xf0)))).toBe("10000000" + "0000");
    });

    it("sends no more than it holds, whatever its first byte says", () => {
      expect(bits(play(chunk(0x0102, 0, 0x01)))).toBe("10000000");
    });

    it("is sent at 300 baud after a change to it, as the other blocks are", () => {
      expect(bits(play(chunk(0x0117, ...u16(300)), chunk(0x0102, 8 + 6, 0x01)), 4)).toBe("10");
    });
  });

  describe("a block of security cycles", () => {
    // Chunk 0114: a 24-bit count of cycles, two letters, and the cycles
    // eight to a byte, "the most significant bit represents the first cycle
    // on the tape"; "slow cycles (at the base frequency) are denoted by 0
    // bits", fast ones by 1. A 'P' for the first letter has the first cycle
    // "replaced by a single high pulse", and for the second the last by a
    // low one. Stepped over as well.
    const cyclesOf = (count: number, first: string, last: string, ...packed: number[]) =>
      play(chunk(0x0114, ...u24(count), first.charCodeAt(0), last.charCodeAt(0), ...packed));

    it("sends each cycle slow or fast, the first of a byte from its highest bit", () => {
      // 1011 0000, and five of them: fast, slow, fast, fast, slow.
      expect(cyclesOf(5, "W", "W", 0xb0)).toEqual([500, 500, 1000, 1000, 500, 500, 500, 500, 1000, 1000]);
    });

    it("sends half of its first cycle, or of its last, where the letter is P", () => {
      expect(cyclesOf(3, "P", "W", 0xa0)).toEqual([500, 1000, 1000, 500, 500]);
      expect(cyclesOf(3, "W", "P", 0xa0)).toEqual([500, 500, 1000, 1000, 500]);
    });

    it("sends no more cycles than it holds, whatever its count says", () => {
      expect(cyclesOf(0xffffff, "W", "W", 0xff)).toHaveLength(16);
    });
  });

  describe("a defined format data block", () => {
    it("sends the parity bit the chunk asks for by letter", () => {
      // 01H has one bit set. Start, eight data bits low bit first, parity, stop.
      expect(bits(play(defined(8, "E", 1, 0x01)))).toBe("0" + "10000000" + "1" + "1");
      expect(bits(play(defined(8, "O", 1, 0x01)))).toBe("0" + "10000000" + "0" + "1");
      expect(bits(play(defined(8, "N", 1, 0x01)))).toBe("0" + "10000000" + "1");
    });

    it("makes the parity of the bits it sends even, or odd", () => {
      expect(bits(play(defined(8, "E", 1, 0x03)))).toBe("0" + "11000000" + "0" + "1");
      expect(bits(play(defined(8, "O", 1, 0x03)))).toBe("0" + "11000000" + "1" + "1");
    });

    it("still takes the numbers the reader used to look for", () => {
      expect(bits(play(defined(8, 2, 1, 0x01)))).toBe("0" + "10000000" + "1" + "1");
      expect(bits(play(defined(8, 1, 1, 0x01)))).toBe("0" + "10000000" + "0" + "1");
    });

    it("sends as many data bits as the chunk says, and their parity alone", () => {
      // Seven bits of C1H are 41H: two set. The eighth is not sent, and not counted.
      expect(bits(play(defined(7, "E", 1, 0xc1)))).toBe("0" + "1000001" + "0" + "1");
      expect(bits(play(defined(7, "N", 2, 0x7f)))).toBe("0" + "1111111" + "11");
    });

    it("adds the extra short wave a negative stop bit count asks for", () => {
      // -1: one stop bit, then a single wave at twice the base frequency.
      expect(play(defined(8, "N", -1, 0xff))).toEqual([1000, 1000, ...new Array<number>(8 * 4).fill(500), 500, 500, 500, 500, 500, 500]);
      expect(bits(play(defined(8, "N", -2, 0x00))).startsWith("0" + "00000000" + "11")).toBe(true);
    });

    it("sends every packet of the chunk", () => {
      expect(bits(play(defined(8, "N", 1, 0x00, 0xff)))).toBe("0" + "00000000" + "1" + "0" + "11111111" + "1");
    });
  });

  describe("a change of data encoding format", () => {
    const format = (baud: number) => chunk(0x0117, ...u16(baud));
    /** Chunk 0100: bytes with the usual start and stop bit. */
    const data = (...bytes: number[]) => chunk(0x0100, ...bytes);

    it("sends each bit four times as long at 300 baud", () => {
      // The chunk was read as a switch between two modulations and ignored.
      const played = play(format(300), data(0x01));

      expect(bits(played, 4)).toBe("0" + "10000000" + "1");
      expect(played.reduce((sum, pulse) => sum + pulse, 0)).toBe(10 * 4 * 2000);
    });

    it("goes back to one cycle a bit at 1200 baud, and applies to defined blocks too", () => {
      expect(bits(play(format(300), format(1200), data(0x01)))).toBe("0" + "10000000" + "1");
      expect(bits(play(format(300), defined(8, "E", 1, 0x01)), 4)).toBe("0" + "10000000" + "1" + "1");
    });

    it("leaves the format as it was for a value the format does not define", () => {
      expect(bits(play(format(600), data(0x01)))).toBe("0" + "10000000" + "1");
    });
  });
});
