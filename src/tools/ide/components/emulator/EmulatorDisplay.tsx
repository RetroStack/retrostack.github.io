"use client";

import React, { createElement, useEffect, useState } from "react";
import { useLatest } from "@/core/hooks/useLatest";
import { screenReaderText, screenText } from "@/tools/ide/lib/screen-text";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import type { DisplayConfig } from "@/tools/ide/lib/types/machine-config";
import { useDisplayStore, type PhosphorType } from "@/tools/ide/store/display-store";
import { displayRegistry } from "./display-registry";
import { registerAllUiPlugins } from "./register-ui-plugins";
import { PHOSPHOR_COLORS } from "./phosphor-colors";

// Displays only. The hardware side lives in the worker, which registers it itself — pulling
// registerAllPlugins() in here was what dragged every component factory onto the main
// thread, and every display adapter into the worker.
registerAllUiPlugins();

export { PHOSPHOR_COLORS };

interface EmulatorDisplayProps {
  machineId: string;
  displayConfig?: DisplayConfig;
  characterRomOverride?: Uint8Array | null;
  lowercaseMod?: boolean;
  crtEffects?: boolean;
  screenScale?: number;
  phosphorType?: PhosphorType;
}

/**
 * What the screen shows, for a screen reader: the text an agent is given of
 * it, in a region that is read and not seen. It follows the screen about
 * once a second. The machine draws many frames in that time, and a region
 * that changed with each of them would never be read to its end.
 */
function ScreenReaderText(props: { display: DisplayConfig | undefined; buffer: Uint8Array | null; cpuState: Record<string, unknown>; lowercaseMod?: boolean }) {
  const latest = useLatest(props);
  const [text, setText] = useState(() => screenReaderText(screenText(props)));
  useEffect(() => {
    const timer = setInterval(() => setText(screenReaderText(screenText(latest.current))), 1000);
    return () => clearInterval(timer);
  }, [latest]);

  if (text === null) return null;
  return (
    <pre className="sr-only" aria-live="polite">
      {text}
    </pre>
  );
}

export default function EmulatorDisplay({ machineId, displayConfig, characterRomOverride, lowercaseMod, crtEffects = true, screenScale = 2, phosphorType = "green" }: EmulatorDisplayProps) {
  const displayBuffer = useEmulatorStore((s) => s.displayBuffer);
  const cpuState = useEmulatorStore((s) => s.cpuState);
  const runState = useEmulatorStore((s) => s.runState);
  const readAloud = useDisplayStore((s) => s.screenReaderText);

  const running = runState === "running";
  const phosphor = PHOSPHOR_COLORS[phosphorType];

  const DisplayComponent = displayRegistry.resolve(machineId, displayConfig?.type);

  if (!DisplayComponent) {
    return (
      <div
        style={{
          padding: 32,
          textAlign: "center",
          color: "var(--text-muted)",
          fontFamily: "monospace",
        }}
      >
        {machineId
          ? `Unknown machine: ${machineId}`
          : "No machine loaded. Select a target to begin."}
      </div>
    );
  }

  // The component is a stable reference registered once in displayRegistry, not one
  // created here; createElement renders it without reading as a component definition.
  const content: React.ReactNode = createElement(DisplayComponent, {
    displayBuffer,
    displayConfig,
    cpuState,
    running,
    phosphorType,
    screenScale,
    characterRomOverride,
    lowercaseMod,
  });

  const spoken = readAloud ? <ScreenReaderText display={displayConfig} buffer={displayBuffer} cpuState={cpuState} lowercaseMod={lowercaseMod} /> : null;

  if (!crtEffects) {
    return (
      <div className="crt-display" style={{ position: "relative", maxWidth: "100%", maxHeight: "100%" }}>
        {content}
        {spoken}
      </div>
    );
  }

  // Scale CRT effects proportionally to screen size
  const s = screenScale;
  const bloomRgba = `${phosphor.r},${phosphor.g},${phosphor.b}`;
  const bloomFilter = `drop-shadow(0 0 ${2 * s}px rgba(${bloomRgba},0.9)) drop-shadow(0 0 ${5 * s}px rgba(${bloomRgba},0.5)) drop-shadow(0 0 ${10 * s}px rgba(${bloomRgba},0.25)) drop-shadow(0 0 ${20 * s}px rgba(${bloomRgba},0.1))`;
  const scanlineSize = Math.max(1, Math.round(s / 2)); // dark line thickness
  const scanlinePitch = s; // total period = scale (1px dark + 1px clear at 2x)
  const scanlineBg = `repeating-linear-gradient(to bottom, rgba(0,0,0,0.3) 0px, rgba(0,0,0,0.3) ${scanlineSize}px, transparent ${scanlineSize}px, transparent ${scanlinePitch}px)`;

  return (
    /*
      `maxWidth`/`maxHeight` alongside `overflow: hidden`.

      The hidden overflow is here to clip the scanline overlay to the screen, and
      it also hid the fact that the canvas inside was wider than the panel — the
      scroll container outside never saw anything to scroll to, so the cut-off
      part of the display was simply gone. The canvas now fits itself; these keep
      this wrapper from exceeding the panel either.
    */
    <div
      className="crt-display"
      style={{ position: "relative", overflow: "hidden", maxWidth: "100%", maxHeight: "100%" }}
    >
      <div style={{ filter: bloomFilter }}>
        {content}
      </div>
      {spoken}
      <div
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: scanlineBg,
          mixBlendMode: "multiply",
        }}
      />
    </div>
  );
}
