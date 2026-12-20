/**
 * What to do with a build's segments once the assembler has made them.
 */
import type { ProgramSegment } from "@/tools/ide/lib/types/assembler";

/**
 * The segments as one image, which is what a binary file is: from the lowest
 * address to the end of the highest, zero where nothing was assembled, and
 * the later segment where two cover the same address.
 */
export function programImage(segments: ProgramSegment[]): ProgramSegment {
  if (segments.length === 0) return { address: 0, bytes: new Uint8Array(0) };
  if (segments.length === 1) return segments[0];

  const start = Math.min(...segments.map((segment) => segment.address));
  const end = Math.max(...segments.map((segment) => segment.address + segment.bytes.length));
  const bytes = new Uint8Array(end - start);
  for (const segment of segments) bytes.set(segment.bytes, segment.address - start);
  return { address: start, bytes };
}

/**
 * The segments for a build loaded at `loadAddress` instead of at its origin:
 * every one moved by the same distance, within the 64K the machines address,
 * so the program keeps its shape.
 */
export function relocateSegments(segments: ProgramSegment[], origin: number, loadAddress: number): ProgramSegment[] {
  const distance = loadAddress - origin;
  if (distance === 0) return segments;
  return segments.map((segment) => ({ address: (segment.address + distance) & 0xffff, bytes: segment.bytes }));
}
