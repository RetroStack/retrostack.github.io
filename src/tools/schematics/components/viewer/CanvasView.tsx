"use client";

import { useEffect, useRef, useState } from "react";
import type { Overlay } from "@/tools/schematics/lib/render/core/canvasRenderer";
import { NetName } from "@/tools/schematics/components/viewer/NetName";
import type { HoverText } from "@/tools/schematics/lib/viewer/hoverText";
import { ViewController, ViewRequests, type Scene, type ViewEvents, type ViewRequest } from "@/tools/schematics/lib/viewer/viewController";
import type { ZoomAction, ZoomRequest } from "@/tools/schematics/lib/viewer/viewerStore";

const NO_OVERLAYS: readonly Overlay[] = [];

/** What each zoom does to a view, from its buttons or from a request. */
const ZOOM: Record<ZoomAction, (view: Pick<ViewController<unknown>, "zoom" | "fit">) => void> = {
  in: (view) => view.zoom(1),
  out: (view) => view.zoom(-1),
  fit: (view) => view.fit(),
};

/** The buttons laid over each view: name, tooltip, icon (a path in a 16 px box) and their zoom. */
const ZOOM_BUTTONS: { label: string; title: string; icon: string; action: ZoomAction }[] = [
  { label: "Zoom in", title: "Zoom in", icon: "M3 8h10M8 3v10", action: "in" },
  { label: "Zoom out", title: "Zoom out", icon: "M3 8h10", action: "out" },
  { label: "Fit view", title: "Fit the view (Home)", icon: "M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4", action: "fit" },
];

interface CanvasViewProps<T> extends Omit<ViewEvents<T>, "onHover"> {
  scene: Scene<T>;
  /** Nets to draw highlighted. */
  highlight: ReadonlySet<number>;
  /** Boxes drawn above the scene, such as selected parts. */
  overlays?: readonly Overlay[];
  /** A selection made in the other view to follow, fitted when `zoom` is set. */
  follow?: ViewRequest;
  /** A pin to bring into view, zoomed in to read it when `zoom` is set. */
  focus?: ViewRequest;
  /** A zoom asked from outside the view, applied once; one made before the view opened is not. */
  zoom?: ZoomRequest;
  /** Tooltip text for the item under the pointer. */
  describe?: (hit: T) => HoverText;
  label: string;
}

/** A canvas showing one scene, with KiCad-style zoom, pan, Home to fit, click to pick, zoom buttons and a hover tooltip. */
export function CanvasView<T>({ scene, highlight, overlays = NO_OVERLAYS, follow, focus, zoom, describe, label, onPick, onActivate, onEscape }: CanvasViewProps<T>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controllerRef = useRef<ViewController<T> | null>(null);
  const requestsRef = useRef<ViewRequests | null>(null);
  const zoomed = useRef(zoom?.id);
  const [hover, setHover] = useState<{ text: HoverText; x: number; y: number; left: boolean }>();

  useEffect(() => {
    const controller = new ViewController<T>(canvasRef.current!);
    controllerRef.current = controller;
    requestsRef.current = new ViewRequests(controller);
    return () => {
      controller.dispose();
      controllerRef.current = null;
      requestsRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setScene(scene);
  }, [scene]);

  useEffect(() => {
    controllerRef.current?.setHighlight(highlight);
  }, [highlight]);

  useEffect(() => {
    controllerRef.current?.setOverlays(overlays);
  }, [overlays]);

  useEffect(() => {
    const onHover = (hit: T | undefined, [x, y]: [number, number]) => {
      // Near the right edge the tip opens to the left of the pointer.
      setHover(hit && describe ? { text: describe(hit), x, y, left: x > (canvasRef.current?.clientWidth ?? 0) - 240 } : undefined);
    };
    controllerRef.current?.setEvents({ onPick, onActivate, onEscape, onHover });
  }, [onPick, onActivate, onEscape, describe]);

  useEffect(() => {
    requestsRef.current?.update(follow, focus);
  }, [follow, focus]);

  useEffect(() => {
    if (!zoom || zoom.id === zoomed.current || !controllerRef.current) return;
    zoomed.current = zoom.id;
    ZOOM[zoom.action](controllerRef.current);
  }, [zoom]);

  return (
    <>
      <canvas ref={canvasRef} aria-label={label} tabIndex={0} className="block h-full w-full touch-none outline-none" />
      <div role="group" aria-label="Zoom" className="absolute right-3 bottom-3 flex divide-x divide-retro-grid overflow-hidden rounded border border-retro-grid bg-retro-navy/90 shadow">
        {ZOOM_BUTTONS.map(({ label: name, title, icon, action }) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={title}
            onClick={(event) => {
              if (controllerRef.current) ZOOM[action](controllerRef.current);
              // After a click, Home and Esc act on this view; keyboard users stay on the button.
              if (event.detail > 0) canvasRef.current?.focus({ preventScroll: true });
            }}
            className="flex size-8 items-center justify-center text-text-secondary hover:bg-retro-grid/30 hover:text-text-primary"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <path d={icon} />
            </svg>
          </button>
        ))}
      </div>
      {hover && (
        <div
          role="tooltip"
          style={{ left: hover.x, top: hover.y }}
          className={`pointer-events-none absolute z-10 mt-4 max-w-60 rounded border border-retro-grid bg-retro-navy/95 px-2 py-1 text-xs text-text-primary shadow ${hover.left ? "-translate-x-full -ml-3" : "ml-3"}`}
        >
          <div>
            {hover.text.title}
            {hover.text.detail && (
              <span className="text-text-muted">
                {" · "}
                <NetName name={hover.text.detail} />
              </span>
            )}
          </div>
          {hover.text.net !== undefined && (
            <div className="text-retro-pink">
              <NetName name={hover.text.net} />
            </div>
          )}
        </div>
      )}
    </>
  );
}
