"use client";

import { formatAnchor, type Anchor, type WaveformAnnotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { AnchorResolution } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { ScopeScreen } from "@/tools/schematics/components/viewer/ScopeScreen";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import { useCapture } from "@/tools/schematics/hooks/useCapture";
import type { LoadedProject } from "@/tools/schematics/lib/viewer/loadProject";
import { netDisplayName } from "@/tools/schematics/lib/viewer/netReport";

/** A capture on the scope screen, each probed channel labelled with its pin and net. */
export function CaptureView({ loaded, annotation, resolve }: { loaded: LoadedProject; annotation: WaveformAnnotation; resolve: (anchor: Anchor) => AnchorResolution }) {
  const state = useCapture(loaded.reader.annotations, annotation.capture);
  if (state.status === "loading") return <p className="text-text-muted">Loading capture…</p>;
  if (state.status === "error") return <p className="text-status-error">{state.message}</p>;
  const labels = Object.fromEntries(
    annotation.channels.flatMap(({ name, anchor }) => {
      if (!anchor) return [];
      const resolution = resolve(anchor);
      const sch = resolution.ok ? resolution.target.sch : undefined;
      const net = sch !== undefined ? netDisplayName(loaded, sch) : resolution.ok && resolution.target.pcb !== undefined ? loaded.board?.nets[resolution.target.pcb]?.name : undefined;
      return [
        [
          name,
          <>
            {"net" in anchor ? <NetName name={anchor.net} /> : `${anchor.ref} pin ${anchor.pin}`}
            {net !== undefined && !("net" in anchor) && (
              <span className="text-text-muted">
                {" "}
                (<NetName name={net} />)
              </span>
            )}
            {!resolution.ok && <span className="text-status-error"> ({formatAnchor(anchor)} is not in the design)</span>}
          </>,
        ],
      ];
    }),
  );
  return <ScopeScreen capture={state.capture} provenance={annotation.provenance} title={annotation.title} labels={labels} />;
}
