"use client";

import React from "react";
import { Led } from "./Led";
import { FRONT_PANEL_STATUS_LAMPS } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import { FRONT_PANEL_BUTTONS, type FrontPanelButton } from "@/tools/ide/lib/front-panel";

/**
 * How one machine's front panel looks. The two machines have the same lamps,
 * switches and buttons, wired the same way; what differs is paint and the
 * shape of a switch. The colours are the hardware's and stay literal.
 */
export interface FrontPanelLook {
  /** The name on the panel */
  title: string;
  /** The panel's face */
  background: string;
  /** The control buttons' face */
  buttonBackground: string;
  switch: {
    width: number;
    borderRadius: number;
    border: string;
    /** The switch's body: on the IMSAI's paddles its colour says which way it stands. */
    background: (up: boolean) => string;
    /** The part that moves */
    lever: { width: number; height: number; background: string; top: (up: boolean) => number };
  };
}

export const FRONT_PANEL_LOOKS = {
  /** Altair 8800: toggle switches on a blue-grey face. */
  altair8800: {
    title: "ALTAIR 8800",
    background: "linear-gradient(to bottom, #6688aa, #556688)",
    buttonBackground: "#333",
    switch: {
      width: 14,
      borderRadius: 3,
      border: "1px solid #555",
      background: () => "var(--text-muted)",
      lever: { width: 12, height: 14, background: "var(--text-secondary)", top: (up) => (up ? 0 : 16) },
    },
  },
  /** IMSAI 8080: red and blue paddles on a dark face. */
  imsai8080: {
    title: "IMSAI 8080",
    background: "linear-gradient(to bottom, #2a2a3a, #1a1a2a)",
    buttonBackground: "#444",
    switch: {
      width: 18,
      borderRadius: 4,
      border: "1px solid #333",
      background: (up) => (up ? "#cc2222" : "#2244cc"),
      lever: { width: 16, height: 6, background: "#ddd", top: (up) => (up ? 2 : 24) },
    },
  },
} satisfies Record<string, FrontPanelLook>;

interface FrontPanelProps {
  look: FrontPanelLook;
  addressLeds: number;
  dataLeds: number;
  statusLeds: number;
  running: boolean;
  /** The sixteen switches as the machine has them, A15 on the left. */
  switches: number;
  onSwitches?: (value: number) => void;
  onButton?: (button: FrontPanelButton) => void;
}

function PanelSwitch({
  look,
  index,
  up,
  onToggle,
}: {
  look: FrontPanelLook["switch"];
  index: number;
  up: boolean;
  onToggle: (index: number) => void;
}) {
  return (
    // A button, so the keyboard comes to it and Space and Enter throw it; named as the panel letters it.
    <button
      type="button"
      role="switch"
      aria-checked={up}
      aria-label={`A${index}`}
      onClick={() => onToggle(index)}
      style={{
        width: look.width,
        height: 32,
        background: look.background(up),
        borderRadius: look.borderRadius,
        cursor: "pointer",
        position: "relative",
        margin: "0 2px",
        border: look.border,
      }}
    >
      <span
        style={{
          display: "block",
          width: look.lever.width,
          height: look.lever.height,
          background: look.lever.background,
          borderRadius: 2,
          position: "absolute",
          left: 0,
          top: look.lever.top(up),
          transition: "top 0.1s",
        }}
      />
    </button>
  );
}

export default function FrontPanel({
  look,
  addressLeds,
  dataLeds,
  statusLeds,
  running,
  switches,
  onSwitches,
  onButton,
}: FrontPanelProps) {
  // The switches are the machine's: where they stand comes back with every frame.
  const handleToggle = (index: number) => onSwitches?.(switches ^ (1 << index));

  return (
    <div
      style={{
        background: look.background,
        padding: 24,
        borderRadius: 8,
        fontFamily: "monospace",
        color: "var(--text-primary)",
        minWidth: 600,
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 8, fontSize: 12 }}>
        {look.title}
      </div>

      {/* Status LEDs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 8, justifyContent: "center" }}>
        {FRONT_PANEL_STATUS_LAMPS.map((label, i) => (
          <div key={label} style={{ textAlign: "center", fontSize: 8 }}>
            <Led on={!!(statusLeds & (1 << i))} />
            <div>{label}</div>
          </div>
        ))}
        <div style={{ textAlign: "center", fontSize: 8, marginLeft: 8 }}>
          <Led on={running} />
          <div>RUN</div>
        </div>
      </div>

      {/* Address LEDs (A15-A0) */}
      <div style={{ marginBottom: 4, textAlign: "center" }}>
        <div style={{ fontSize: 9, marginBottom: 2 }}>ADDRESS</div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 16 }, (_, i) => (
            <Led key={i} on={!!(addressLeds & (1 << (15 - i)))} />
          ))}
        </div>
      </div>

      {/* Data LEDs (D7-D0) */}
      <div style={{ marginBottom: 12, textAlign: "center" }}>
        <div style={{ fontSize: 9, marginBottom: 2 }}>DATA</div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 8 }, (_, i) => (
            <Led key={i} on={!!(dataLeds & (1 << (7 - i)))} />
          ))}
        </div>
      </div>

      {/* Address and data switches */}
      <div style={{ marginBottom: 12, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 16 }, (_, i) => (
            <PanelSwitch key={i} look={look.switch} index={15 - i} up={!!(switches & (1 << (15 - i)))} onToggle={handleToggle} />
          ))}
        </div>
      </div>

      {/* Control buttons */}
      <div
        style={{
          display: "flex",
          gap: 6,
          justifyContent: "center",
          flexWrap: "wrap",
        }}
      >
        {FRONT_PANEL_BUTTONS.map((label) => (
          <button
            key={label}
            onClick={() => onButton?.(label)}
            style={{
              padding: "4px 8px",
              fontSize: 9,
              fontFamily: "monospace",
              background: look.buttonBackground,
              color: "var(--text-primary)",
              border: "1px solid #666",
              borderRadius: 3,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
