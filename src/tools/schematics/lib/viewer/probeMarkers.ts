import { annotationAnchors, type AnnotationsFile } from "@/tools/schematics/lib/annotations/annotationTypes";
import type { Rgba, Vec2 } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import type { Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";
import { channelColor } from "@/tools/schematics/lib/scope/channelColors";

/** A pin with something recorded on it, and the colour of its marker. */
export interface ProbeMarker {
  ref: string;
  pin: string;
  /** The scope channel's trace colour for a capture, white for notes and pictures. */
  color: Rgba;
}

const NOTE_COLOR: Rgba = [255, 255, 255, 1];
const MARKER_STROKE: Rgba = [20, 20, 20, 0.9];

/** One marker per annotated pin; a capture channel's colour wins over a note, the first capture over later ones. */
export function probeMarkers(file: AnnotationsFile): ProbeMarker[] {
  const anchors = file.items.flatMap((annotation) => annotationAnchors(annotation));
  const markers = new Map<string, ProbeMarker>();
  for (const { anchor, channel } of [...anchors.filter((a) => a.channel), ...anchors.filter((a) => !a.channel)]) {
    if (!("ref" in anchor)) continue;
    const key = `${anchor.ref}:${anchor.pin}`;
    if (!markers.has(key)) markers.set(key, { ref: anchor.ref, pin: anchor.pin, color: channel ? channelColor(channel) : NOTE_COLOR });
  }
  return [...markers.values()];
}

export function markerOverlay(marker: ProbeMarker, at: Vec2): Overlay {
  return { kind: "marker", at, fill: marker.color, stroke: MARKER_STROKE };
}
