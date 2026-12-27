/**
 * BASICODE cassette encoding.
 *
 * A cross-platform standard for distributing BASIC programs via radio
 * broadcast and cassette tape. Uses a 1200-baud KCS-compatible FSK scheme:
 *   "0" = 1 cycle of 1200 Hz
 *   "1" = 2 cycles of 2400 Hz
 *
 * Systems: Multi-system — used across ZX Spectrum, BBC Micro, MSX, C64,
 *          Acorn, Amstrad CPC, and others. Originated in the Netherlands
 *          for NOS radio broadcast distribution.
 *
 * Serial framing: 1 start bit + 8 data bits + 2 stop bits, LSB first. The
 * highest bit of every byte is sent inverted, so an ASCII character goes out
 * with it set.
 *
 * BASICODE adds a header/footer structure:
 *   - 5-second leader tone (2400 Hz continuous "1" bits)
 *   - STX byte (0x02, on the tape 0x82) marks start of data
 *   - ASCII text data (BASICODE-encoded BASIC program)
 *   - ETX byte (0x03, on the tape 0x83) marks end of data
 *   - Checksum byte (XOR of all bytes including STX/ETX)
 *   - 1-second trailer tone
 *
 * As the format is described (Wikipedia's BASICODE page). It does not say
 * of which bytes the checksum is, as written or as sent: here it is of the
 * bytes as sent, which is what a loader has in hand. This used to send every
 * byte as it stood, 02H first, which no machine's loader looks for; a tape
 * written that way is still read.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { KcsParams } from "./kcs";
import { kcsEncode, kcsDecode } from "./kcs";
import { checksumProblem, type CheckedDecode } from "./checked-decode";

export const BASICODE_PARAMS: KcsParams = {
  baudRate: 1200,
  zeroFreqHz: 1200,
  oneFreqHz: 2400,
  zeroCyclesPerBit: 1,
  oneCyclesPerBit: 2,
  bitOrder: "lsb",
  startBits: 1,
  stopBits: 2,
  parity: "none",
  leaderDurationMs: 5000,
  trailerDurationMs: 1000,
};

/** The highest bit, which is sent inverted. */
const INVERTED = 0x80;
const STX = 0x02;
const ETX = 0x03;

export function basicodeEncode(data: Uint8Array, clockHz: number): Transition[] {
  // STX + data + ETX, each as it is sent, and the XOR of those after them.
  const framed = new Uint8Array(data.length + 3);
  framed[0] = STX ^ INVERTED;
  for (let i = 0; i < data.length; i++) framed[i + 1] = data[i] ^ INVERTED;
  framed[data.length + 1] = ETX ^ INVERTED;

  let checksum = 0;
  for (let i = 0; i <= data.length + 1; i++) {
    checksum ^= framed[i];
  }
  framed[data.length + 2] = checksum;

  return kcsEncode(framed, clockHz, BASICODE_PARAMS);
}

export function basicodeDecode(transitions: Transition[], clockHz: number): Uint8Array {
  return basicodeDecodeChecked(transitions, clockHz).bytes;
}

/** The same bytes, and what the block's checksum says of them. */
export function basicodeDecodeChecked(transitions: Transition[], clockHz: number): CheckedDecode {
  return basicodeBlock(kcsDecode(transitions, clockHz, BASICODE_PARAMS));
}

/**
 * A block as its bytes are on the tape: what is between its start and end
 * marks, and what the checksum after the end mark says of it. The encoder
 * writes that checksum, and the decoder never read it.
 */
export function basicodeBlock(framed: Uint8Array): CheckedDecode {
  if (framed.length < 3) return { bytes: new Uint8Array(0), problems: [] };

  // The block's start as it is on a tape: 82H. A tape this converter wrote
  // before it inverted anything has 02H there, and its bytes as they stood.
  let inverted = INVERTED;
  let stxIdx = framed.indexOf(STX ^ INVERTED);
  if (stxIdx < 0) {
    inverted = 0;
    stxIdx = framed.indexOf(STX);
  }
  if (stxIdx < 0) return { bytes: framed, problems: [] }; // No framing found, return raw

  const etxIdx = framed.indexOf(ETX ^ inverted, stxIdx + 1);
  // Extract data between STX and ETX, or all that follows STX where there is no ETX
  const bytes = framed.slice(stxIdx + 1, etxIdx < 0 ? undefined : etxIdx).map((byte) => byte ^ inverted);
  // The checksum is the XOR of the bytes as they were sent, from the start mark through the end mark.
  if (etxIdx < 0 || etxIdx + 1 >= framed.length) return { bytes, problems: ["The tape ends before the block's checksum, so the block could not be checked."] };
  const made = framed.subarray(stxIdx, etxIdx + 1).reduce((xor, byte) => xor ^ byte, 0);
  return { bytes, problems: checksumProblem("The block", "its", framed[etxIdx + 1], made) };
}
