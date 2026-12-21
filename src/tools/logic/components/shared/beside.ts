/**
 * Where to put a tooltip or a menu beside the control it belongs to.
 *
 * Against the window (`position: fixed`), from the control's own rectangle,
 * and not against the control (`position: absolute`): the tool rails scroll,
 * and a box that scrolls clips whatever hangs out of it, sideways as well.
 * A menu that opened beside a rail button was cut off at the rail's edge.
 */

import type { CSSProperties } from "react";

export type Side = "top" | "bottom" | "left" | "right";

/**
 * The style that places a box on `side` of `rect`, `gap` pixels off.
 * A tooltip is centred on the control ("centre"); a menu beside a rail starts
 * level with the control's top ("start").
 */
export function besideRect(rect: DOMRect, side: Side, align: "centre" | "start", gap = 8): CSSProperties {
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const centreX = rect.left + rect.width / 2;
  const centreY = rect.top + rect.height / 2;
  switch (side) {
    case "top":
      return { position: "fixed", bottom: height - rect.top + gap, left: centreX, transform: "translateX(-50%)" };
    case "bottom":
      return { position: "fixed", top: rect.bottom + gap, left: centreX, transform: "translateX(-50%)" };
    case "left":
      return align === "centre"
        ? { position: "fixed", right: width - rect.left + gap, top: centreY, transform: "translateY(-50%)" }
        : { position: "fixed", right: width - rect.left + gap, top: rect.top };
    case "right":
      return align === "centre"
        ? { position: "fixed", left: rect.right + gap, top: centreY, transform: "translateY(-50%)" }
        : { position: "fixed", left: rect.right + gap, top: rect.top };
  }
}

/** How far up a box that runs past the bottom of the window has to move to be inside it; 0 when it fits. */
export function liftIntoWindow(box: { top: number; bottom: number }, margin = 8): number {
  const overhang = box.bottom - (document.documentElement.clientHeight - margin);
  if (overhang <= 0) return 0;
  return Math.min(overhang, Math.max(0, box.top - margin));
}
