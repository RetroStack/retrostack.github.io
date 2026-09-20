/**
 * Where a DIP's pins land when you drop it into a different DIP's socket.
 *
 * A DIP numbers pin 1 at the top left, down the left side to n/2, then n/2+1
 * at the bottom right and up to n. So a part sitting in a socket with more
 * pins occupies a contiguous band of rows, and which band is the one degree
 * of freedom - the offset. That is the whole geometry of a ROM adapter: a
 * 24-pin 2732 socket takes a 28-pin 2764 two rows down, and the two rows left
 * over at each end are what you tie off.
 *
 * @module resources/catalog/lib/substitution/geometry
 */

/**
 * Map a pin of the smaller package onto a pin of the larger one.
 *
 * `small` and `large` are pin counts, both even; `offset` is how many rows
 * down from the top the smaller package sits, 0 to (large - small) / 2.
 */
export function placePin(pin: number, small: number, large: number, offset: number): number {
  const half = small / 2;
  return pin <= half ? pin + offset : pin + (large - small) - offset;
}

/** Every offset a package of `small` pins can take inside one of `large`. */
export function offsetsFor(small: number, large: number): number[] {
  if (large < small || (large - small) % 2 !== 0) return [];
  const span = (large - small) / 2;
  return Array.from({ length: span + 1 }, (_, i) => i);
}

/** Which physical row a pin sits on, counting from the top. Pin 1 is row 1. */
export function rowOf(pin: number, pinCount: number): number {
  const half = pinCount / 2;
  return pin <= half ? pin : pinCount - pin + 1;
}

/** Which side of the package a pin is on. */
export function sideOf(pin: number, pinCount: number): "left" | "right" {
  return pin <= pinCount / 2 ? "left" : "right";
}
