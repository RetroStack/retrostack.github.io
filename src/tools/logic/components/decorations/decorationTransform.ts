/**
 * The transform a decoration's group carries: flipped about the shape's
 * centre, then turned about the same point.
 *
 * Every shape draws itself unflipped and unturned and leaves both to this one
 * attribute, so resizing and hit-testing can undo it the same way for all of
 * them (see `lib/decoration-geometry.ts`).
 */
import type { Point } from "@/tools/logic/lib/types";

/** `undefined` for a shape that is neither flipped nor turned, so its group gets no attribute at all. */
export function decorationTransform(center: Point, rotation?: number, flipH?: boolean, flipV?: boolean): string | undefined {
  const transforms: string[] = [];
  if (flipH || flipV) {
    // A flip is a scale about the centre: out to the origin, mirrored, and back.
    transforms.push(`translate(${center.x}, ${center.y})`, `scale(${flipH ? -1 : 1}, ${flipV ? -1 : 1})`, `translate(${-center.x}, ${-center.y})`);
  }
  if (rotation) transforms.push(`rotate(${rotation} ${center.x} ${center.y})`);
  return transforms.length > 0 ? transforms.join(" ") : undefined;
}
