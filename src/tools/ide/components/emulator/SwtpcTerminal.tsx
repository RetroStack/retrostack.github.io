"use client";

import React from "react";
import TerminalView from "./TerminalView";

interface SwtpcTerminalProps {
  displayBuffer: Uint8Array | null;
  cursorX: number;
  cursorY: number;
  textColor?: string;
  glowColor?: string;
}

export default function SwtpcTerminal({
  displayBuffer,
  cursorX,
  cursorY,
  textColor = "#dddddd",
  glowColor,
}: SwtpcTerminalProps) {
  return (
    <TerminalView
      displayBuffer={displayBuffer}
      cols={80}
      rows={24}
      cursorX={cursorX}
      cursorY={cursorY}
      textColor={textColor}
      bgColor="#000000"
      glowColor={glowColor}
    />
  );
}
