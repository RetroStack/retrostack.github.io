/**
 * The TRS-80's own tape file, for the Tape Converter: a leader of zero
 * bytes, the sync byte A5, and the data, as the Level II ROM writes a tape
 * and as other emulators read and write a .cas.
 *
 * It is the converter's format alone, and is not in the registry the
 * emulator's deck looks in. The deck gives a TRS-80 .cas to the machine as
 * it is, and the machine's cassette interface makes the signal itself; a
 * format registered there would have the deck play this one's signal
 * instead. Atari and MSX tapes are .cas files too: they say what they are in
 * their first bytes and are tried first.
 *
 * @module tools/ide/lib/tape-converter/cas-trs80-format
 */

import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import { casToTransitions, hasOwnLeader, transitionsToCasFile } from "@/tools/ide/lib/core/emulator/components/trs80/cas-encoding";

/** Level II's speed. The codec reads no other, so a 250-baud Level I tape is not this format's. */
const BAUD = 500;

export const casTrs80Format: CassetteFormat = {
  id: "cas-trs80",
  name: "CAS (TRS-80)",
  extensions: [".cas"],
  priority: 10,
  // Known by its leader and sync byte: a file with neither is not told from any other bytes.
  detect: hasOwnLeader,
  toTransitions: (data, clockHz) => casToTransitions(data, clockHz, BAUD),
  fromTransitions: (transitions, clockHz) => transitionsToCasFile(transitions, clockHz, BAUD),
};
