/**
 * The full-viewport screensaver overlay.
 *
 * Portalled to `document.body`, above everything, swallowing input. Dismissal
 * is explicit only - the title-bar close button, Stop, or Escape - which is
 * what removes the entire class of race a "any input exits" screensaver has
 * to defend against: no arming delay, no movement threshold, and a close
 * button that is always reachable because moving the mouse toward it cannot
 * dismiss the thing first.
 *
 * @module core/screensaver/components/ScreensaverOverlay
 */
"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { DefragMap } from "@/core/screensaver/components/DefragMap";
import { DefragWindow } from "@/core/screensaver/components/DefragWindow";
import { LegendDialog } from "@/core/screensaver/components/LegendDialog";
import { useDefragEngine } from "@/core/screensaver/hooks/useDefragEngine";
import { suspendUnlockedContext } from "@/core/screensaver/lib/audioUnlock";
import {
  MAP_HEIGHT_PX,
  MAP_WIDTH_PX,
  MAX_WINDOW_SCALE,
  WINDOW_HEIGHT_PX,
  WINDOW_MARGIN_PX,
  WINDOW_WIDTH_PX,
} from "@/core/screensaver/lib/constants";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";

/** The element the app renders into, hidden from AT while the overlay is up. */
const APP_ROOT_ID = "app-root";

/** SSR guard, following BottomSheet: `document` does not exist at build time. */
const subscribeToNothing = () => () => {};

/** Integer scale only, so the one-pixel bevels stay one crisp pixel. */
function windowScale(width: number, height: number): number {
  const fit = Math.min(
    (width - WINDOW_MARGIN_PX) / WINDOW_WIDTH_PX,
    (height - WINDOW_MARGIN_PX) / WINDOW_HEIGHT_PX,
  );
  return Math.max(1, Math.min(MAX_WINDOW_SCALE, Math.floor(fit)));
}

export interface ScreensaverOverlayProps {
  driveLetter: string;
  reducedMotion: boolean;
  /** Whether the drive is silent, and whether an idle page starts the screensaver: the visitor's, from the settings. */
  muted: boolean;
  autoStart: boolean;
  onMuteToggle: () => void;
  onAutoStartToggle: () => void;
  onClose: () => void;
  /**
   * Which disk to lay down. Supplied by the caller rather than generated
   * here, so this component reads no clock and renders identically for the
   * same props - which is also what lets a test pin the map.
   */
  seed: number;
}

export function ScreensaverOverlay({
  driveLetter,
  reducedMotion,
  muted,
  autoStart,
  onMuteToggle,
  onAutoStartToggle,
  onClose,
  seed,
}: ScreensaverOverlayProps) {
  const isClient = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [scale, setScale] = useState(1);

  const containerRef = useFocusTrap<HTMLDivElement>({
    isActive: true,
    restoreFocus: true,
    autoFocus: true,
  });

  const { percent, phase } = useDefragEngine({
    canvasRef,
    seed,
    paused,
    muted,
    reducedMotion,
  });

  useEffect(() => {
    const measure = () => setScale(windowScale(window.innerWidth, window.innerHeight));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  /**
   * Swallow every key while the overlay is up.
   *
   * Not politeness: without this the dismissing keystroke lands in whatever
   * had focus - a Monaco buffer, or the IDE's emulated keyboard matrix, which
   * forwards `window` keydowns straight into the running machine. Capture
   * phase with `stopImmediatePropagation` is the only place that beats both.
   */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Escape") onClose();
    };
    const swallow = (event: Event) => event.preventDefault();

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("wheel", swallow, { capture: true, passive: false });
    window.addEventListener("touchmove", swallow, { capture: true, passive: false });

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("wheel", swallow, true);
      window.removeEventListener("touchmove", swallow, true);
    };
  }, [onClose]);

  /**
   * Hide the app behind the overlay from assistive tech and the tab order.
   *
   * No body scroll lock: BottomSheet and MobileMenu both reset
   * `body.style.overflow` unconditionally, and tool pages put the body into
   * `position: fixed` through a `:has()` rule, so a third writer would corrupt
   * all of them. The overlay is fixed and swallows wheel and touch anyway.
   */
  useEffect(() => {
    const appRoot = document.getElementById(APP_ROOT_ID);
    appRoot?.setAttribute("inert", "");
    return () => appRoot?.removeAttribute("inert");
  }, []);

  /** Nothing should whine at a tab nobody is looking at. */
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        setPaused(true);
        suspendUnlockedContext();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      suspendUnlockedContext();
    };
  }, []);

  const togglePause = useCallback(() => setPaused((value) => !value), []);

  if (!isClient) return null;

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center overflow-hidden"
      style={{
        zIndex: "var(--z-screensaver)",
        backgroundColor: "#000000",
        overscrollBehavior: "none",
        touchAction: "none",
      }}
      data-testid="screensaver-overlay"
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Screensaver - Disk Defragmenter"
        style={{ transform: `scale(${scale})`, transformOrigin: "center" }}
      >
        <DefragWindow
          driveLetter={driveLetter}
          percent={percent}
          phase={phase}
          paused={paused}
          muted={muted}
          autoStart={autoStart}
          onMuteToggle={onMuteToggle}
          onAutoStartToggle={onAutoStartToggle}
          onPauseToggle={togglePause}
          onLegend={() => setLegendOpen(true)}
          onClose={onClose}
        >
          <div style={{ width: MAP_WIDTH_PX, height: MAP_HEIGHT_PX }}>
            <DefragMap canvasRef={canvasRef} percent={percent} />
          </div>
        </DefragWindow>

        {legendOpen && <LegendDialog onClose={() => setLegendOpen(false)} />}
      </div>
    </div>,
    document.body,
  );
}
