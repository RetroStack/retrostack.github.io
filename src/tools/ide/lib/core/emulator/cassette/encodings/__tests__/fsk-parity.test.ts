/**
 * The serial-frame decoder used to strip the parity bit without looking at it, so a
 * tape read with the wrong parity setting — or a damaged frame — decoded as clean data.
 */
import { kcsEncode, KCS_STANDARD } from "@/tools/ide/lib/core/emulator/cassette/encodings/kcs";
import {
  decodeFskSerialBytes,
  decodeFskSerialFrames,
  halfPeriodTStates,
  measureHalfCycles,
} from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";
import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";

const CLOCK = 1_000_000;
const DATA = new Uint8Array([0x00, 0x01, 0x55, 0xaa, 0xff, 0x7e]);

function tape(parity: "none" | "even" | "odd"): Transition[] {
  return kcsEncode(DATA, CLOCK, { ...KCS_STANDARD, parity, leaderDurationMs: 100 });
}

function decode(transitions: Transition[], parity: "none" | "even" | "odd") {
  const zeroHalf = halfPeriodTStates(CLOCK, KCS_STANDARD.zeroFreqHz);
  const oneHalf = halfPeriodTStates(CLOCK, KCS_STANDARD.oneFreqHz);
  return decodeFskSerialFrames(
    measureHalfCycles(transitions),
    (zeroHalf + oneHalf) / 2,
    KCS_STANDARD.zeroCyclesPerBit,
    KCS_STANDARD.oneCyclesPerBit,
    { bitOrder: "lsb", startBits: 1, stopBits: 2, parity },
  );
}

describe("serial frame parity", () => {
  it.each(["even", "odd"] as const)("counts no errors when the %s-parity tape is read as such", (parity) => {
    expect(decode(tape(parity), parity)).toEqual({ bytes: DATA, parityErrors: 0 });
  });

  it("counts every frame whose parity bit disagrees with its data", () => {
    // An odd-parity tape read as even: the bit is wrong in every frame; the data still
    // decodes, which is exactly why the mismatch needs reporting.
    expect(decode(tape("odd"), "even")).toEqual({ bytes: DATA, parityErrors: DATA.length });
  });

  it("keeps the bytes-only entry point for callers without parity", () => {
    const zeroHalf = halfPeriodTStates(CLOCK, KCS_STANDARD.zeroFreqHz);
    const oneHalf = halfPeriodTStates(CLOCK, KCS_STANDARD.oneFreqHz);
    const bytes = decodeFskSerialBytes(
      measureHalfCycles(tape("none")),
      (zeroHalf + oneHalf) / 2,
      KCS_STANDARD.zeroCyclesPerBit,
      KCS_STANDARD.oneCyclesPerBit,
      { bitOrder: "lsb", startBits: 1, stopBits: 2, parity: "none" },
    );
    expect(bytes).toEqual(DATA);
  });
});
