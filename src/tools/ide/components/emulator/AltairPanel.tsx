"use client";

import React, { useState } from "react";
import { Led } from "./Led";
import { STATUS_LABELS, CONTROL_BUTTONS } from "./front-panel-shared";

interface AltairPanelProps {
  addressLeds: number;
  dataLeds: number;
  statusLeds: number;
  running: boolean;
  onSwitch?: (action: string, value?: number) => void;
}

function ToggleSwitch({
  index,
  onToggle,
}: {
  index: number;
  onToggle: (index: number, up: boolean) => void;
}) {
  const [up, setUp] = useState(false);

  return (
    <div
      onClick={() => {
        const next = !up;
        setUp(next);
        onToggle(index, next);
      }}
      style={{
        width: 14,
        height: 32,
        background: "var(--text-muted)",
        borderRadius: 3,
        cursor: "pointer",
        position: "relative",
        margin: "0 2px",
        border: "1px solid #555",
      }}
    >
      <div
        style={{
          width: 12,
          height: 14,
          background: "var(--text-secondary)",
          borderRadius: 2,
          position: "absolute",
          left: 0,
          top: up ? 0 : 16,
          transition: "top 0.1s",
        }}
      />
    </div>
  );
}

export default function AltairPanel({
  addressLeds,
  dataLeds,
  statusLeds,
  running,
  onSwitch,
}: AltairPanelProps) {
  const handleToggle = (index: number, up: boolean) => {
    onSwitch?.("toggle", up ? index : -(index + 1));
  };

  return (
    <div
      style={{
        background: "linear-gradient(to bottom, #6688aa, #556688)",
        padding: 24,
        borderRadius: 8,
        fontFamily: "monospace",
        color: "var(--text-primary)",
        minWidth: 600,
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 8, fontSize: 12 }}>
        ALTAIR 8800
      </div>

      {/* Status LEDs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 8, justifyContent: "center" }}>
        {STATUS_LABELS.map((label, i) => (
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

      {/* Address/Data toggle switches */}
      <div style={{ marginBottom: 12, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {Array.from({ length: 16 }, (_, i) => (
            <ToggleSwitch key={i} index={15 - i} onToggle={handleToggle} />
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
        {CONTROL_BUTTONS.map((label) => (
          <button
            key={label}
            onClick={() => onSwitch?.(label)}
            style={{
              padding: "4px 8px",
              fontSize: 9,
              fontFamily: "monospace",
              background: "#333",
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
