"use client";

import React, { useCallback, useEffect, useId, useRef, useMemo, useState } from "react";
import { useTerminalStore } from "@/tools/ide/store/terminal-store";
import { useDisplayStore } from "@/tools/ide/store/display-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

import { copyToClipboard, readFromClipboard } from "@/tools/ide/lib/clipboard";
const PHOSPHOR_COLORS = {
  green: { text: "#33ff33", glow: "#33ff3360", bg: "#001a00" },
  amber: { text: "#ffb000", glow: "#ffb00060", bg: "#1a0f00" },
  white: { text: "var(--text-primary)", glow: "#e0e0e060", bg: "#0a0a0a" },
};

export default function TerminalPanel() {
  const terminal = useTerminalStore((s) => s.terminal);
  const revision = useTerminalStore((s) => s.revision);
  const cursorX = useTerminalStore((s) => s.cursorX);
  const cursorY = useTerminalStore((s) => s.cursorY);
  const sendInput = useTerminalStore((s) => s.sendInput);
  const clear = useTerminalStore((s) => s.clear);
  const phosphorType = useDisplayStore((s) => s.phosphorType);
  const hasSerial = useEmulatorStore((s) => s.hasSerial);
  const containerRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [selection, setSelection] = useState<{ startRow: number; startCol: number; endRow: number; endCol: number } | null>(null);
  const [selecting, setSelecting] = useState(false);

  const colors = PHOSPHOR_COLORS[phosphorType];

  const lines = useMemo(() => {
    const _rev = revision;
    return terminal.getScreen();
  }, [terminal, revision]);

  // Get row/col from mouse event
  const posFromEvent = useCallback((e: React.MouseEvent) => {
    const pre = containerRef.current?.querySelector("pre");
    if (!pre) return null;
    const rect = pre.getBoundingClientRect();
    const col = Math.floor((e.clientX - rect.left) / 7.8); // approximate char width
    const row = Math.floor((e.clientY - rect.top) / 16);
    return { row: Math.max(0, row), col: Math.max(0, col) };
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!e.shiftKey) return; // Only select with Shift held
    const pos = posFromEvent(e);
    if (!pos) return;
    setSelection({ startRow: pos.row, startCol: pos.col, endRow: pos.row, endCol: pos.col });
    setSelecting(true);
    e.preventDefault();
  }, [posFromEvent]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!selecting) return;
    const pos = posFromEvent(e);
    if (!pos || !selection) return;
    setSelection({ ...selection, endRow: pos.row, endCol: pos.col });
  }, [selecting, selection, posFromEvent]);

  const handleMouseUp = useCallback(() => {
    setSelecting(false);
  }, []);

  // Get selected text
  const getSelectedText = useCallback(() => {
    if (!selection) return "";
    const { startRow, startCol, endRow, endCol } = selection;
    const minRow = Math.min(startRow, endRow);
    const maxRow = Math.max(startRow, endRow);
    const result: string[] = [];
    for (let r = minRow; r <= maxRow; r++) {
      const line = lines[r] ?? "";
      if (minRow === maxRow) {
        const s = Math.min(startCol, endCol);
        const e = Math.max(startCol, endCol);
        result.push(line.substring(s, e + 1));
      } else if (r === minRow) {
        result.push(line.substring(startRow <= endRow ? startCol : endCol));
      } else if (r === maxRow) {
        result.push(line.substring(0, startRow <= endRow ? endCol + 1 : startCol + 1));
      } else {
        result.push(line);
      }
    }
    return result.map(l => l.trimEnd()).join("\n");
  }, [selection, lines]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // Tab moves the focus on, as everywhere. Taken for the machine, it kept
      // whoever tabbed in here; Ctrl+I is the tab the machine gets.
      if (e.key === "Tab") return;

      // Copy selection
      if ((e.ctrlKey || e.metaKey) && e.key === "c" && selection) {
        e.preventDefault();
        const text = getSelectedText();
        if (text) void copyToClipboard(text);
        return;
      }

      // Paste
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        e.preventDefault();
        void readFromClipboard().then((text) => {
          if (!sendInput || text === null) return;
          for (const ch of text) {
            sendInput(ch.charCodeAt(0));
          }
        });
        return;
      }

      if (!sendInput) return;
      e.preventDefault();
      e.stopPropagation();

      // Clear selection on typing
      if (selection) setSelection(null);

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        sendInput(e.key.charCodeAt(0));
      } else if (e.key === "Enter") {
        sendInput(0x0d);
      } else if (e.key === "Backspace") {
        sendInput(0x08);
      } else if (e.key === "Escape") {
        sendInput(0x1b);
      } else if (e.key === "ArrowUp") {
        sendInput(0x1b); sendInput(0x41);
      } else if (e.key === "ArrowDown") {
        sendInput(0x1b); sendInput(0x42);
      } else if (e.key === "ArrowRight") {
        sendInput(0x1b); sendInput(0x43);
      } else if (e.key === "ArrowLeft") {
        sendInput(0x1b); sendInput(0x44);
      } else if (e.ctrlKey && e.key >= "a" && e.key <= "z") {
        sendInput(e.key.charCodeAt(0) - 0x60);
      } else if (e.key === "Delete") {
        sendInput(0x7f);
      }
    },
    [sendInput, selection, getSelectedText],
  );

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  // Check if a character position is selected
  const isSelected = useCallback((row: number, col: number) => {
    if (!selection) return false;
    const { startRow, startCol, endRow, endCol } = selection;
    const minRow = Math.min(startRow, endRow);
    const maxRow = Math.max(startRow, endRow);
    if (row < minRow || row > maxRow) return false;
    if (minRow === maxRow) {
      const s = Math.min(startCol, endCol);
      const e = Math.max(startCol, endCol);
      return col >= s && col <= e;
    }
    if (row === minRow) return col >= (startRow <= endRow ? startCol : endCol);
    if (row === maxRow) return col <= (startRow <= endRow ? endCol : startCol);
    return true;
  }, [selection]);

  /*
   * Eleven of the fifteen shipped machines have no serial device at all, and the
   * Terminal panel opens for every one of them — so it rendered a blank green
   * screen indistinguishable from a terminal that is connected and simply idle.
   * Saying which it is costs nothing and answers the question.
   */
  if (!hasSerial) {
    return (
      <div
        className="h-full w-full flex items-center justify-center p-6 text-center"
        style={{ background: colors.bg }}
      >
        <p style={{ color: colors.text, opacity: 0.7, fontSize: 12, lineHeight: 1.6 }}>
          This machine has no serial port.
          <br />
          The terminal shows output from machines that have one — the SBC-85, the
          SWTPC 6800 and the TRS-80 with the expansion interface.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col" style={{ background: colors.bg }}>
      {/*
        Beside the terminal, not in it: everything typed in the terminal goes
        to the machine, a Space on a button included. The screen is the page's
        own: clearing it tells the machine nothing, as on a real terminal.
      */}
      <div className="flex justify-end px-2 pt-1">
        <button
          type="button"
          onClick={() => {
            clear();
            // Nothing is left to have selected.
            setSelection(null);
          }}
          title="Clear the terminal's screen"
          className="text-[10px] px-1.5 py-0.5 rounded"
          style={{ color: colors.text, border: `1px solid ${colors.glow}` }}
        >
          Clear
        </button>
      </div>
      <div
        ref={containerRef}
        tabIndex={0}
        data-takes-typing
        aria-label="Terminal"
        aria-describedby={hintId}
        onKeyDown={handleKeyDown}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="flex-1 min-h-0 w-full overflow-auto outline-none cursor-text select-none"
        style={{ padding: 8 }}
      >
        <span id={hintId} className="sr-only">
          What is typed here goes to the machine. Tab moves on; Ctrl+I sends it a tab.
        </span>
        <pre
          style={{
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: 13,
            lineHeight: "16px",
            color: colors.text,
            margin: 0,
            textShadow: `0 0 4px ${colors.glow}, 0 0 8px ${colors.glow}`,
            whiteSpace: "pre",
          }}
        >
          {lines.map((line, row) => (
            <div key={row} style={{ height: 16 }}>
              {line.split("").map((ch, col) => {
                const isCursor = row === cursorY && col === cursorX;
                const isSel = isSelected(row, col);
                return (
                  <span
                    key={col}
                    style={{
                      background: isCursor ? colors.text : isSel ? "rgba(100,150,255,0.3)" : undefined,
                      color: isCursor ? colors.bg : undefined,
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
              {row === cursorY && cursorX >= line.length && (
                <span style={{ background: colors.text, color: colors.bg }}>{" "}</span>
              )}
            </div>
          ))}
        </pre>
      </div>
    </div>
  );
}
