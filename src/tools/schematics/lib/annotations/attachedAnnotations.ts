import { annotationAnchors, type Anchor, type Annotation, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";

/** An annotation with those of its anchors that land on the nets asked about. */
export interface AttachedAnnotation {
  annotation: Annotation;
  anchors: { anchor: Anchor; channel?: string }[];
}

/**
 * Annotations with an anchor on one of the schematic nets `sch` or board nets `pcb`, or
 * on a pin of one of the devices `refs`, in file order.
 */
export function annotationsOnNets(
  file: AnnotationsFile,
  resolve: (anchor: Anchor) => AnchorResolution,
  sch: ReadonlySet<number>,
  pcb: ReadonlySet<number>,
  refs: ReadonlySet<string> = new Set(),
): AttachedAnnotation[] {
  return file.items.flatMap((annotation) => {
    const anchors = annotationAnchors(annotation).filter(({ anchor }) => {
      if ("ref" in anchor && refs.has(anchor.ref)) return true;
      const resolution = resolve(anchor);
      if (!resolution.ok) return false;
      const { target } = resolution;
      return (target.sch !== undefined && sch.has(target.sch)) || (target.pcb !== undefined && pcb.has(target.pcb));
    });
    return anchors.length > 0 ? [{ annotation, anchors }] : [];
  });
}
