"use client";

import type { Anchor } from "@/tools/schematics/lib/annotations/annotationTypes";
import { annotationAnchors } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { AttachedAnnotation } from "@/tools/schematics/lib/annotations/attachedAnnotations";
import type { AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { AnnotationCard } from "@/tools/schematics/components/viewer/AnnotationCard";
import { CaptureView } from "@/tools/schematics/components/viewer/CaptureView";
import { useViewer } from "@/tools/schematics/hooks/useViewer";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";

/** Selects an anchor's net and, for a pin, shows the pin on its sheet and board. */
function useShowAnchor(loaded: LoadedProject, resolve: (anchor: Anchor) => AnchorResolution) {
  const pickNet = useViewer((state) => state.pickNet);
  const locate = useViewer((state) => state.locate);
  return (anchor: Anchor) => {
    const resolution = resolve(anchor);
    if (!resolution.ok) return;
    const { sch, pcb } = resolution.target;
    if (sch !== undefined) pickNet("schematic", sch, "replace", "external");
    else if (pcb !== undefined) pickNet("board", pcb, "replace", "external");
    if ("ref" in anchor) {
      const node = sch === undefined ? undefined : loaded.netlist.nets[sch]?.nodes.find((n) => n.ref === anchor.ref && n.pin === anchor.pin);
      locate({ ref: anchor.ref, pin: anchor.pin, ...(node && { sheet: node.sheet, symbol: node.symbol }) });
    }
  };
}

/** Notes, pictures and captures on the selected nets. */
export function AttachedAnnotations({ loaded, attached, resolve }: { loaded: LoadedProject; attached: AttachedAnnotation[]; resolve: (anchor: Anchor) => AnchorResolution }) {
  const showAnchor = useShowAnchor(loaded, resolve);
  return (
    <div aria-label="Notes and captures">
      {attached.map(({ annotation, anchors }) => (
        <AnnotationCard key={annotation.id} imageUrl={loaded.reader.annotations?.url} annotation={annotation} anchors={anchors} onAnchor={showAnchor} resolve={resolve}>
          {annotation.kind === "waveform" && <CaptureView loaded={loaded} annotation={annotation} resolve={resolve} />}
        </AnnotationCard>
      ))}
    </div>
  );
}

/** Every annotation of the project, for when nothing is selected; an anchor selects its net. */
export function AnnotationIndex({ loaded, resolve }: { loaded: LoadedProject; resolve: (anchor: Anchor) => AnchorResolution }) {
  const showAnchor = useShowAnchor(loaded, resolve);
  const { items } = loaded.annotations;
  if (items.length === 0 && !loaded.annotationsProblem) return null;
  return (
    <div className="border-t border-retro-grid/50">
      <h2 className="px-3 pt-2 text-xs text-text-muted">Notes and captures in this project</h2>
      {loaded.annotationsProblem && <p className="px-3 py-1 text-xs text-status-error">annotations/index.json could not be read: {loaded.annotationsProblem}</p>}
      {items.map((annotation) => (
        <AnnotationCard key={annotation.id} imageUrl={loaded.reader.annotations?.url} annotation={annotation} anchors={annotationAnchors(annotation)} onAnchor={showAnchor} resolve={resolve} />
      ))}
    </div>
  );
}
