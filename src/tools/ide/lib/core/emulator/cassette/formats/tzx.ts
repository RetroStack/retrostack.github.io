/**
 * TZX file format parser — ZX Spectrum tape images.
 *
 * TZX is the most popular format for Spectrum tape preservation.
 * It stores tape data as a sequence of typed blocks, many of which
 * contain explicit pulse timing in T-states at a 3.5 MHz reference clock.
 *
 * Specification: TZX v1.20
 * Reference: https://worldofspectrum.net/TZXformat.html
 *
 * Blocks that hold signal, all of them read:
 *   0x10 — Standard Speed Data (ROM timing)
 *   0x11 — Turbo Speed Data (custom timing)
 *   0x12 — Pure Tone
 *   0x13 — Pulse Sequence
 *   0x14 — Pure Data Block
 *   0x15 — Direct Recording
 *   0x18 — CSW Recording (RLE, or Z-RLE: the same pulses in a zlib stream)
 *   0x19 — Generalized Data Block (alphabets of symbols and streams that name them)
 *   0x20 — Pause
 *   0x2B — Set Signal Level
 *
 * Blocks that say in what order the others are played, all of them followed.
 * The file's blocks are indexed first, since these count in blocks:
 *   0x23 — Jump to Block
 *   0x24, 0x25 — Loop Start and Loop End
 *   0x26, 0x27 — Call Sequence and Return from Sequence
 *
 * Blocks that hold no signal, stepped over:
 *   0x21, 0x22 — Group Start and End
 *   0x30–0x35, 0x40, 0x5A — text, archive and hardware information, a snapshot, a glue block
 *
 * What cannot be played as the tape asks is said, through the list of
 * warnings the caller hands over, and the tape is played without it:
 *   0x28 — Select Block (a choice of what to load)
 *   0x20 with a pause of 0, 0x2A — the tape asking to be stopped
 *   any block ID not listed here, such as the two C64 blocks of versions before 1.20
 *
 * A pulse here is the time to its closing edge: the line holds for the
 * pulse's length and then changes. A symbol of a generalized block that
 * begins "with no edge", or at a level the line already has, lengthens what
 * went before instead.
 *
 * Systems: ZX Spectrum 48K/128K/+2/+3, Timex Sinclair 2068.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { scaleTStates, encodePulse } from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";

import { readU16, readU24, readU32 } from "./bytes";
import { assertTapeBudget, assertTransitionCount, inflateTapeData } from "@/tools/ide/lib/core/emulator/cassette/tape-budget";

const TZX_SIGNATURE = [0x5a, 0x58, 0x54, 0x61, 0x70, 0x65, 0x21, 0x1a]; // "ZXTape!\x1A"
const TZX_REF_CLOCK = 3500000;

/** Standard ROM timing defaults (used by block 0x10) */
const ROM_PILOT_PULSE = 2168;
const ROM_SYNC_1 = 667;
const ROM_SYNC_2 = 735;
const ROM_ZERO_PULSE = 855;
const ROM_ONE_PULSE = 1710;
const ROM_PILOT_HEADER = 8063;
const ROM_PILOT_DATA = 3223;

/**
 * How many blocks may be played before the tape is taken to be going round
 * without end. A loop may ask for 65,535 turns of a few blocks that hold no
 * signal; a jump back over blocks that hold none never ends at all, and no
 * limit on the tape's length would catch it.
 */
const MAX_BLOCKS_PLAYED = 1_000_000;

/**
 * What reading a tape may cost, counted over the whole tape: a unit for each
 * sample of a direct recording, each byte of a CSW recording, packed and
 * unpacked, each symbol of a generalized block and each entry of its tables
 * and its pilot stream. Four hours of direct recording at 48 kHz is under
 * seven hundred million.
 *
 * The tape's length and its count of edges bound what a tape plays. They do
 * not see work that plays nothing: samples that never change, symbols with
 * no edge and no length, a stream unpacked each time a loop comes round to
 * it. A few bytes can ask for any amount of that.
 */
const MAX_TAPE_WORK = 1_000_000_000;

/** What unpacking a Z-RLE recording costs, however little is in it: ten thousand of them is a tape's whole allowance. */
const Z_RLE_UNPACK_WORK = 100_000;

/** How many bytes follow a block's ID, by the ID. A block not listed says so in its first four, as the format has required since 1.10. */
function bodyLength(data: Uint8Array, id: number, body: number): number {
  const byte = (at: number) => data[at] ?? 0;
  switch (id) {
    case 0x10: return 4 + readU16(data, body + 2);
    case 0x11: return 18 + readU24(data, body + 15);
    case 0x12: return 4;
    case 0x13: return 1 + 2 * byte(body);
    case 0x14: return 10 + readU24(data, body + 7);
    case 0x15: return 8 + readU24(data, body + 5);
    case 0x20: return 2;
    case 0x21: return 1 + byte(body);
    case 0x22: return 0;
    case 0x23: return 2;
    case 0x24: return 2;
    case 0x25: return 0;
    case 0x26: return 2 + 2 * readU16(data, body);
    case 0x27: return 0;
    case 0x28: return 2 + readU16(data, body);
    case 0x2a: return 4;
    case 0x30: return 1 + byte(body);
    case 0x31: return 2 + byte(body + 1);
    case 0x32: return 2 + readU16(data, body);
    case 0x33: return 1 + 3 * byte(body);
    // Two blocks from before version 1.10, which say their length their own
    // way and not in the four bytes the rule below goes by.
    case 0x34: return 8; // Emulation Info
    case 0x40: return 4 + readU24(data, body + 1); // Snapshot: a type, three bytes of length, and the snapshot
    case 0x35: return 20 + readU32(data, body + 16);
    case 0x5a: return 9;
    default:
      // 0x18, 0x19, 0x2B, and any block this reader does not know.
      return body + 4 <= data.length ? 4 + readU32(data, body) : data.length - body;
  }
}

/**
 * Where each block of the file begins, past its ID, in order. Jumps and
 * calls count in blocks, so the blocks are found before any is played. A
 * file can be a block a byte: more than could ever be played are not kept.
 */
function indexBlocks(data: Uint8Array): number[] {
  const bodies: number[] = [];
  let offset = 10; // past the header
  while (offset < data.length) {
    if (bodies.length === MAX_BLOCKS_PLAYED) {
      throw new Error(`This TZX holds more than ${MAX_BLOCKS_PLAYED.toLocaleString("en-US")} blocks, which no tape does.`);
    }
    const body = offset + 1;
    bodies.push(body);
    offset = body + bodyLength(data, data[offset]!, body);
  }
  return bodies;
}

const TAPE_ASKS_TO_STOP = "This TZX asks for the tape to be stopped part way, for what follows to be loaded later. It is played on without a stop.";

/** A signed 16-bit count of blocks, as a jump and a call give it. */
const blocksBy = (data: Uint8Array, offset: number) => (readU16(data, offset) << 16) >> 16;

/** A symbol of a generalized data block: how its first pulse begins, and its pulses in T-states. */
interface TzxSymbol {
  /** 0 with an edge, 1 with none, 2 at the low level, 3 at the high. */
  polarity: number;
  pulses: number[];
}

/**
 * Encode a data block with pilot/sync/data pulses (used by blocks 0x10, 0x11, 0x14).
 */
function encodeDataBlock(
  transitions: Transition[],
  tState: number,
  level: boolean,
  clockHz: number,
  data: Uint8Array,
  pilotPulse: number,
  pilotCount: number,
  sync1: number,
  sync2: number,
  zeroPulse: number,
  onePulse: number,
  usedBitsInLastByte: number,
  pauseMs: number,
): { tState: number; level: boolean } {
  const s = (t: number) => scaleTStates(t, TZX_REF_CLOCK, clockHz);

  // Pilot tone
  for (let i = 0; i < pilotCount; i++) {
    ({ tState, level } = encodePulse(transitions, tState, level, s(pilotPulse)));
  }

  // Sync pulses (only if pilot was generated)
  if (pilotCount > 0) {
    ({ tState, level } = encodePulse(transitions, tState, level, s(sync1)));
    ({ tState, level } = encodePulse(transitions, tState, level, s(sync2)));
  }

  // Data bits
  for (let i = 0; i < data.length; i++) {
    assertTransitionCount(transitions.length);
    const byte = data[i];
    const bitsToEncode = (i === data.length - 1) ? usedBitsInLastByte : 8;
    for (let bit = 7; bit >= 8 - bitsToEncode; bit--) {
      const isOne = ((byte >> bit) & 1) === 1;
      const pulseDuration = s(isOne ? onePulse : zeroPulse);
      ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
      ({ tState, level } = encodePulse(transitions, tState, level, pulseDuration));
    }
  }

  // Pause after block
  if (pauseMs > 0) {
    const pauseTStates = Math.round((pauseMs / 1000) * clockHz);
    tState += pauseTStates;
  }

  return { tState, level };
}

/**
 * Parse TZX file and convert to transitions. What cannot be played as the
 * tape asks is added to `warnings`, each thing once.
 */
function tzxToTransitions(data: Uint8Array, clockHz: number, warnings?: string[]): Transition[] {
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;
  const s = (t: number) => scaleTStates(t, TZX_REF_CLOCK, clockHz);
  const warn = (message: string) => {
    if (warnings && !warnings.includes(message)) warnings.push(message);
  };

  // Validate header
  if (data.length < 10) return [];
  for (let i = 0; i < 8; i++) {
    if (data[i] !== TZX_SIGNATURE[i]) return [];
  }

  const blocks = indexBlocks(data);
  // The loop being played: the block it begins at, and how many more times it is due.
  let loop: { start: number; remaining: number } | null = null;
  // The call being answered: the block that made it, and which of its sequences is next.
  let call: { from: number; next: number } | null = null;
  let played = 0;
  let index = 0;
  // What reading has cost so far, over every block and every time round.
  let work = 0;
  const spend = (units: number) => {
    work += units;
    if (work > MAX_TAPE_WORK) throw new Error("This TZX asks for more than any tape holds, so it cannot be played.");
  };

  /** Where a jump or a call leads. A block the tape does not have ends the tape, and is said. */
  const blockAt = (target: number) => {
    if (target >= 0 && target <= blocks.length) return target;
    warn("A jump in this TZX leads to a block the tape does not have; the tape ends there.");
    return blocks.length;
  };

  while (index < blocks.length) {
    if (++played > MAX_BLOCKS_PLAYED) {
      throw new Error("This TZX's jumps and loops go round without the tape ending, so it cannot be played.");
    }
    const offset = blocks[index]!;
    const blockId = data[offset - 1]!;
    // The block after this one, unless this one says otherwise.
    let next = index + 1;

    switch (blockId) {
      case 0x10: { // Standard Speed Data Block
        const pauseMs = readU16(data, offset);
        const dataLen = readU16(data, offset + 2);
        const blockData = data.slice(offset + 4, offset + 4 + dataLen);

        const flagByte = blockData[0] ?? 0;
        const pilotCount = flagByte < 0x80 ? ROM_PILOT_HEADER : ROM_PILOT_DATA;

        ({ tState, level } = encodeDataBlock(
          transitions, tState, level, clockHz,
          blockData, ROM_PILOT_PULSE, pilotCount,
          ROM_SYNC_1, ROM_SYNC_2,
          ROM_ZERO_PULSE, ROM_ONE_PULSE, 8, pauseMs,
        ));
        break;
      }

      case 0x11: { // Turbo Speed Data Block
        const pilotPulse = readU16(data, offset);
        const sync1 = readU16(data, offset + 2);
        const sync2 = readU16(data, offset + 4);
        const zeroPulse = readU16(data, offset + 6);
        const onePulse = readU16(data, offset + 8);
        const pilotCount = readU16(data, offset + 10);
        const usedBits = data[offset + 12];
        const pauseMs = readU16(data, offset + 13);
        const dataLen = readU24(data, offset + 15);
        const blockData = data.slice(offset + 18, offset + 18 + dataLen);

        ({ tState, level } = encodeDataBlock(
          transitions, tState, level, clockHz,
          blockData, pilotPulse, pilotCount,
          sync1, sync2, zeroPulse, onePulse, usedBits, pauseMs,
        ));
        break;
      }

      case 0x12: { // Pure Tone
        const pulseLen = readU16(data, offset);
        const pulseCount = readU16(data, offset + 2);

        const duration = s(pulseLen);
        for (let i = 0; i < pulseCount; i++) {
          ({ tState, level } = encodePulse(transitions, tState, level, duration));
        }
        break;
      }

      case 0x13: { // Pulse Sequence
        const numPulses = data[offset] ?? 0;
        for (let i = 0; i < numPulses; i++) {
          const pulseLen = readU16(data, offset + 1 + 2 * i);
          ({ tState, level } = encodePulse(transitions, tState, level, s(pulseLen)));
        }
        break;
      }

      case 0x14: { // Pure Data Block (no pilot/sync)
        const zeroPulse = readU16(data, offset);
        const onePulse = readU16(data, offset + 2);
        const usedBits = data[offset + 4];
        const pauseMs = readU16(data, offset + 5);
        const dataLen = readU24(data, offset + 7);
        const blockData = data.slice(offset + 10, offset + 10 + dataLen);

        ({ tState, level } = encodeDataBlock(
          transitions, tState, level, clockHz,
          blockData, 0, 0, 0, 0,
          zeroPulse, onePulse, usedBits, pauseMs,
        ));
        break;
      }

      case 0x15: { // Direct Recording
        const tStatesPerSample = readU16(data, offset);
        const pauseMs = readU16(data, offset + 2);
        const usedBitsLast = data[offset + 4];
        const dataLen = readU24(data, offset + 5);
        const sampleData = data.slice(offset + 8, offset + 8 + dataLen);

        // Samples of no length put every edge of the recording at one moment, and no time passes to stop a tape that repeats it.
        if (tStatesPerSample === 0) throw new Error("TZX block 15 (direct recording) gives a sample length of 0.");
        // Every sample is looked at, and one that does not change makes no edge to be counted.
        spend(sampleData.length * 8);

        const sampleDuration = s(tStatesPerSample);
        let prevBit: boolean = level;

        for (let i = 0; i < sampleData.length; i++) {
          assertTransitionCount(transitions.length);
          const byte = sampleData[i];
          const bitsInByte = (i === sampleData.length - 1) ? usedBitsLast : 8;
          for (let bit = 7; bit >= 8 - bitsInByte; bit--) {
            const currentBit = ((byte >> bit) & 1) === 1;
            if (currentBit !== prevBit) {
              level = currentBit;
              tState += sampleDuration;
              transitions.push({ tState, level });
            } else {
              tState += sampleDuration;
            }
            prevBit = currentBit;
          }
        }

        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        }
        break;
      }

      case 0x18: { // CSW Recording Block
        const blockLen = readU32(data, offset);
        const pauseMs = readU16(data, offset + 4);
        // 3-byte sample rate
        const sampleRate = readU24(data, offset + 6);
        const compressionType = data[offset + 9];
        // const numPulses = readU32(data, offset + 10); // not needed
        let cswData: Uint8Array = data.slice(offset + 14, offset + 4 + blockLen);

        // A recording that cannot be read is said. It was left out of the tape
        // without a word, and a sample rate of 0 made every pulse endless.
        if (compressionType !== 1 && compressionType !== 2) {
          throw new Error(`TZX block 18 (CSW recording) has compression type ${compressionType}, which the format does not define.`);
        }
        if (sampleRate === 0) throw new Error("TZX block 18 (CSW recording) gives a sample rate of 0.");
        if (compressionType === 2) {
          // Z-RLE: the same pulses in a zlib stream, as a CSW file of version 2 packs them.
          // The packed bytes are read whatever they unpack to, and may unpack to nothing.
          spend(Z_RLE_UNPACK_WORK + cswData.length);
          const unpacked = inflateTapeData(cswData, "zlib");
          if (!unpacked) {
            throw new Error("TZX block 18 (CSW recording) is packed with Z-RLE that does not unpack, so this tape cannot be played.");
          }
          cswData = unpacked;
        }
        spend(cswData.length);

        // RLE: a pulse's length in samples as one byte, or a zero and four bytes.
        let si = 0;
        while (si < cswData.length) {
          assertTransitionCount(transitions.length);
          let pulseSamples: number;
          if (cswData[si] !== 0) {
            pulseSamples = cswData[si];
            si++;
          } else {
            if (si + 4 >= cswData.length) break;
            pulseSamples = readU32(cswData, si + 1);
            si += 5;
          }
          const duration = Math.round(pulseSamples * (clockHz / sampleRate));
          ({ tState, level } = encodePulse(transitions, tState, level, duration));
        }

        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        }
        break;
      }

      case 0x19: { // Generalized Data Block
        const end = Math.min(data.length, offset + 4 + readU32(data, offset));
        const pauseMs = readU16(data, offset + 4);
        const pilotCount = readU32(data, offset + 6); // TOTP: symbols in the pilot and sync stream
        const pilotPulses = data[offset + 10] ?? 0; // NPP: the most pulses a pilot or sync symbol has
        const pilotAlphabet = data[offset + 11] || 256; // ASP: a size of 0 is 256
        const dataCount = readU32(data, offset + 12); // TOTD: symbols in the data stream
        const dataPulses = data[offset + 16] ?? 0; // NPD
        const dataAlphabet = data[offset + 17] || 256; // ASD
        let at = offset + 18;

        const tooShort = () => new Error("TZX block 19 (generalized data) says it holds more than it does, so this tape cannot be played.");
        const noSuchSymbol = () => new Error("TZX block 19 (generalized data) names a symbol its alphabet does not have, so this tape cannot be played.");

        /** An alphabet: for each symbol a flags byte and `mostPulses` lengths, a symbol with fewer ended by a length of 0. */
        const alphabet = (size: number, mostPulses: number): TzxSymbol[] => {
          const each = 1 + 2 * mostPulses;
          if (at + size * each > end) throw tooShort();
          spend(size * each);
          const symbols: TzxSymbol[] = [];
          for (let n = 0; n < size; n++, at += each) {
            const pulses: number[] = [];
            for (let p = 0; p < mostPulses; p++) {
              const length = readU16(data, at + 1 + 2 * p);
              if (length === 0) break;
              pulses.push(s(length));
            }
            symbols.push({ polarity: data[at]! & 0x03, pulses });
          }
          return symbols;
        };
        const playSymbol = (symbol: TzxSymbol) => {
          for (let p = 0; p < symbol.pulses.length; p++) {
            if (p > 0 || symbol.polarity === 0) {
              ({ tState, level } = encodePulse(transitions, tState, level, symbol.pulses[p]!));
              continue;
            }
            // The first pulse of a symbol that does not begin with an edge: the
            // line stays as it is for the pulse, or goes to the level asked for.
            const wanted = symbol.polarity === 1 ? level : symbol.polarity === 3;
            tState += symbol.pulses[p]!;
            if (wanted !== level) {
              level = wanted;
              transitions.push({ tState, level });
            }
          }
        };
        // A stream can name more symbols than it takes bytes to write: one that
        // repeats 65,535 times, or one of an alphabet of one, which takes no bits.
        // Each symbol is paid for before it is played, since it may make no edge
        // and take no time; and the tape's limits are looked at after each, since
        // one may be 255 pulses long.
        const play = (symbol: TzxSymbol) => {
          playSymbol(symbol);
          assertTapeBudget(transitions.length, tState, clockHz);
        };

        if (pilotCount > 0) {
          const symbols = alphabet(pilotAlphabet, pilotPulses);
          // Each entry of the stream is a symbol and how many times it is sent.
          if (at + pilotCount * 3 > end) throw tooShort();
          // An entry is read whether or not its symbol is then sent.
          spend(pilotCount);
          for (let n = 0; n < pilotCount; n++, at += 3) {
            const symbol = symbols[data[at]!];
            const repeats = readU16(data, at + 1);
            if (!symbol) throw noSuchSymbol();
            spend(repeats);
            for (let r = 0; r < repeats; r++) play(symbol);
          }
        }

        if (dataCount > 0) {
          const symbols = alphabet(dataAlphabet, dataPulses);
          // Each symbol's number takes as many bits as the alphabet needs, and they are
          // packed from the top bit of each byte down, as the bits of the other data blocks are.
          const bits = Math.ceil(Math.log2(dataAlphabet));
          if (at + Math.ceil((bits * dataCount) / 8) > end) throw tooShort();
          spend(dataCount);
          for (let n = 0, bitAt = 0; n < dataCount; n++) {
            let number = 0;
            for (let b = 0; b < bits; b++, bitAt++) {
              number = (number << 1) | ((data[at + (bitAt >> 3)]! >> (7 - (bitAt & 7))) & 1);
            }
            const symbol = symbols[number];
            if (!symbol) throw noSuchSymbol();
            play(symbol);
          }
        }

        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        }
        break;
      }

      case 0x20: { // Pause / Stop the Tape
        const pauseMs = readU16(data, offset);
        if (pauseMs > 0) {
          tState += Math.round((pauseMs / 1000) * clockHz);
        } else {
          warn(TAPE_ASKS_TO_STOP);
        }
        break;
      }

      case 0x2a: // Stop the Tape if in 48K mode
        warn(TAPE_ASKS_TO_STOP);
        break;

      case 0x2b: { // Set Signal Level
        const signalLevel = data[offset + 4] !== 0;
        // The line moves now, where it is not there already. The level was
        // only noted: the next pulse then ended in an edge to the level the
        // line had kept, which is no edge, and the rest played upside down.
        if (signalLevel !== level) transitions.push({ tState, level: signalLevel });
        level = signalLevel;
        break;
      }

      case 0x23: // Jump to Block: so many blocks on from this one, or back
        next = blockAt(index + blocksBy(data, offset));
        break;

      case 0x24: { // Loop Start: the blocks from here to the Loop End are played this many times
        const repetitions = readU16(data, offset);
        // Loops are not to be nested, the format says; a start inside one replaces it.
        loop = { start: index + 1, remaining: Math.max(1, repetitions) };
        break;
      }
      case 0x25: { // Loop End: back to the start, until it has been played as often as asked
        if (loop && --loop.remaining > 0) next = loop.start;
        else loop = null;
        break;
      }

      case 0x26: { // Call Sequence: play each sequence named, up to its Return, then go on from here
        if (call) {
          warn("A call in this TZX is made from inside a called sequence, which the format does not allow; it is passed over.");
        } else if (readU16(data, offset) > 0) {
          call = { from: index, next: 1 };
          next = blockAt(index + blocksBy(data, offset + 2));
        }
        break;
      }
      case 0x27: { // Return from Sequence: on to the call's next sequence, or to the block after the call
        if (!call) break; // A return that no call goes with.
        const from = blocks[call.from]!;
        if (call.next < readU16(data, from)) {
          next = blockAt(call.from + blocksBy(data, from + 2 + 2 * call.next));
          call.next++;
        } else {
          next = call.from + 1;
          call = null;
        }
        break;
      }

      case 0x28: // Select Block
        warn("TZX block 28 (select block) offers a choice of what to load, which is not offered here: the tape is played straight through.");
        break;

      // Blocks that hold no signal and ask nothing of the player.
      case 0x21: // Group Start
      case 0x22: // Group End
      case 0x30: // Text Description
      case 0x31: // Message Block
      case 0x32: // Archive Info
      case 0x33: // Hardware Type
      case 0x34: // Emulation Info
      case 0x35: // Custom Info Block
      case 0x40: // Snapshot
      case 0x5a: // Glue Block
        break;

      default:
        // It may have held signal. It was stepped over without a word.
        warn(`TZX block ${blockId.toString(16).toUpperCase().padStart(2, "0")} is not one this reader plays, so the tape is played without it.`);
        break;
    }

    // A block can describe far more signal than it takes to write.
    assertTapeBudget(transitions.length, tState, clockHz);
    index = next;
  }

  return transitions;
}

/** Detect TZX by magic bytes */
function detectTzx(data: Uint8Array): boolean {
  if (data.length < 10) return false;
  for (let i = 0; i < 8; i++) {
    if (data[i] !== TZX_SIGNATURE[i]) return false;
  }
  return true;
}

export const tzxFormat: CassetteFormat = {
  id: "tzx",
  name: "TZX (ZX Spectrum)",
  extensions: [".tzx"],
  priority: 90,
  detect: detectTzx,
  toTransitions: tzxToTransitions,
};
