"use client";

import React from "react";
import TerminalView from "./TerminalView";

interface Sbc85TerminalProps {
  displayBuffer: Uint8Array | null;
  cursorX: number;
  cursorY: number;
  cols?: number;
  rows?: number;
  textColor?: string;
  glowColor?: string;
}

export default function Sbc85Terminal({
  displayBuffer,
  cursorX,
  cursorY,
  cols = 80,
  rows = 24,
  textColor = "#33ff33",
  glowColor = "#00aa00",
}: Sbc85TerminalProps) {
  return (
    <TerminalView
      displayBuffer={displayBuffer}
      cols={cols}
      rows={rows}
      cursorX={cursorX}
      cursorY={cursorY}
      textColor={textColor}
      bgColor="#000000"
      glowColor={glowColor}
    />
  );
}
