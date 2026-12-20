"use client";

import React from "react";
import { Led } from "./Led";
import { FRONT_PANEL_STATUS_LAMPS } from "@/tools/ide/lib/core/emulator/components/generic/front-panel";
import { FRONT_PANEL_BUTTONS, type FrontPanelButton } from "@/tools/ide/lib/front-panel";

interface ImsaiPanelProps {
  addressLeds: number;
  dataLeds: number;
  statusLeds: number;
  running: boolean;
  /** The sixteen switches as the machine has them, A15 on the left. */
  switches: number;
  onSwitches?: (value: number) => void;
  onButton?: (button: FrontPanelButton) => void;
}

function PaddleSwitch({
  index,
  up,
  onToggle,
}: {
  index: number;
  up: boolean;
  onToggle: (index: number) => void;
}) {
  return (
    <div
      role="switch"
      aria-checked={up}
      aria-label={`Switch ${index}`}
      onClick={() => onToggle(index)}
      style={{
        width: 18,
        height: 32,
        background: up ? "#cc2222" : "#2244cc",
        borderRadius: 4,
        cursor: "pointer",
        margin: "0 2px",
        border: "1px solid #333",
        position: "relative",
      }}
    >
      <div
        style={{
          width: 16,
          height: 6,
          background: "#ddd",
          borderRadius: 2,
          position: "absolute",
          left: 0,
          top: up ? 2 : 24,
          transition: "top 0.1s",
        }}
      />
    </div>
  );
}

export default function ImsaiPanel({
  addressLeds,
  dataLeds,
  statusLeds,
  running,
  switches,
  onSwitches,
  onButton,
}: ImsaiPanelProps) {
  // The switches are the machine's: where they stand comes back with every frame.
  const handleToggle = (index: number) => onSwitches?.(switches ^ (1 << index));

  return (
    <div
      style={{
        background: "linear-gradient(to bottom, #2a2a3a, #1a1a2a)",
        padding: 24,
        borderRadius: 8,
        fontFamily: "monospace",
        color: "var(--text-primary)",
        minWidth: 600,
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 8, fontSize: 12 }}>
        IMSAI 8080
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

      {/* Address LEDs */}
      <div style={{ marginBottom: 4, textAlign: "center" }}>
        <div style={{ fontSize: 9, marginBottom: 2 }}>ADDRESS</div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 16 }, (_, i) => (
            <Led key={i} on={!!(addressLeds & (1 << (15 - i)))} />
          ))}
        </div>
      </div>

      {/* Data LEDs */}
      <div style={{ marginBottom: 12, textAlign: "center" }}>
        <div style={{ fontSize: 9, marginBottom: 2 }}>DATA</div>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 8 }, (_, i) => (
            <Led key={i} on={!!(dataLeds & (1 << (7 - i)))} />
          ))}
        </div>
      </div>

      {/* Paddle switches */}
      <div style={{ marginBottom: 12, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 16 }, (_, i) => (
            <PaddleSwitch key={i} index={15 - i} up={!!(switches & (1 << (15 - i)))} onToggle={handleToggle} />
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
              background: "#444",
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
