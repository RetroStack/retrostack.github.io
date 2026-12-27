/**
 * DDP file format parser — Coleco Adam Digital Data Pack.
 *
 * The Coleco Adam uses a proprietary high-speed digital tape format
 * with random-access block addressing. Unlike analog cassette formats,
 * DDP is a block-structured digital medium — more like a slow floppy disk.
 *
 * Format:
 *   256 blocks × 1024 bytes = 262,144 bytes (256 KB)
 *   Block 0: directory
 *   Blocks 1–255: data
 *
 * The signal made of one here is this reader's own, and not the Adam's
 * recording: no Adam reads it, and no encoding in the repository reads it
 * back. It is there to draw as a waveform and to save as audio. Each block is
 * sent as:
 *   - A gap of the higher tone
 *   - Sixteen bytes of 16H, then the block's number
 *   - The block's bytes with start/stop framing, 4 kHz for a 0 and 8 kHz for a 1
 *   - The sum of them, as a byte
 *
 * The bytes a pack holds are the file itself, which is how the Tape
 * Converter shows them (`DATA_IMAGE_FORMATS`).
 *
 * Systems: Coleco Adam.
 */

import type { Transition } from "@/tools/ide/lib/core/emulator/cassette/cassette-tape";
import type { CassetteFormat } from "@/tools/ide/lib/core/emulator/cassette/cassette-format-registry";
import {
  halfPeriodTStates,
  encodeFskCycles,
  encodeSerialByte,
} from "@/tools/ide/lib/core/emulator/cassette/encodings/fsk-utils";

const DDP_BLOCK_SIZE = 1024;
const DDP_TOTAL_BLOCKS = 256;
const DDP_TOTAL_SIZE = DDP_BLOCK_SIZE * DDP_TOTAL_BLOCKS;
const DATA_RATE = 8000; // bps
const ZERO_FREQ = 4000; // Hz — "0" bit
const ONE_FREQ = 8000;  // Hz — "1" bit

function ddpToTransitions(data: Uint8Array, clockHz: number): Transition[] {
  const transitions: Transition[] = [];
  let tState = 0;
  let level = false;

  const zeroHalf = halfPeriodTStates(clockHz, ZERO_FREQ);
  const oneHalf = halfPeriodTStates(clockHz, ONE_FREQ);

  // Calculate how many blocks are in the image
  const numBlocks = Math.min(
    Math.ceil(data.length / DDP_BLOCK_SIZE),
    DDP_TOTAL_BLOCKS,
  );

  for (let block = 0; block < numBlocks; block++) {
    const blockOffset = block * DDP_BLOCK_SIZE;
    const blockEnd = Math.min(blockOffset + DDP_BLOCK_SIZE, data.length);

    // Inter-block gap: ~50ms of mark tone
    const gapBits = Math.round((50 / 1000) * DATA_RATE);
    for (let i = 0; i < gapBits; i++) {
      ({ tState, level } = encodeFskCycles(transitions, tState, level, oneHalf, 1));
    }

    // Block preamble: sync pattern (16 bytes of 0x16)
    for (let i = 0; i < 16; i++) {
      ({ tState, level } = encodeSerialByte(
        transitions, 0x16, tState, level,
        zeroHalf, oneHalf, 1, 1,
        { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
      ));
    }

    // Block number
    ({ tState, level } = encodeSerialByte(
      transitions, block & 0xff, tState, level,
      zeroHalf, oneHalf, 1, 1,
      { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
    ));

    // Block data
    for (let i = blockOffset; i < blockEnd; i++) {
      ({ tState, level } = encodeSerialByte(
        transitions, data[i], tState, level,
        zeroHalf, oneHalf, 1, 1,
        { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
      ));
    }

    // Pad if block is short
    for (let i = blockEnd - blockOffset; i < DDP_BLOCK_SIZE; i++) {
      ({ tState, level } = encodeSerialByte(
        transitions, 0x00, tState, level,
        zeroHalf, oneHalf, 1, 1,
        { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
      ));
    }

    // Checksum byte (simple sum of block data mod 256)
    let checksum = 0;
    for (let i = blockOffset; i < blockOffset + DDP_BLOCK_SIZE && i < data.length; i++) {
      checksum = (checksum + data[i]) & 0xff;
    }
    ({ tState, level } = encodeSerialByte(
      transitions, checksum, tState, level,
      zeroHalf, oneHalf, 1, 1,
      { bitOrder: "lsb", startBits: 1, stopBits: 1, parity: "none" },
    ));
  }

  return transitions;
}

/**
 * Detect DDP by file size (256 KB is the standard tape image size).
 * No magic bytes — detection is heuristic.
 */
function detectDdp(data: Uint8Array): boolean {
  return data.length === DDP_TOTAL_SIZE;
}

export const ddpFormat: CassetteFormat = {
  id: "ddp",
  name: "DDP (Coleco Adam Digital Data Pack)",
  extensions: [".ddp"],
  priority: 60, // Lower — detection is size-based heuristic
  detect: detectDdp,
  toTransitions: ddpToTransitions,
};
