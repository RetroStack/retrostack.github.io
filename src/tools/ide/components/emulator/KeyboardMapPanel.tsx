"use client";

import { useState, useEffect, useCallback } from "react";
import { useEditorStore } from "@/tools/ide/store/editor-store";

// Standard keyboard layout rows for visualization
const KEYBOARD_ROWS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";"],
  ["Z", "X", "C", "V", "B", "N", "M", ",", ".", "/"],
];

const SPECIAL_KEYS = [
  { label: "Enter", key: "Enter", width: 2 },
  { label: "Space", key: " ", width: 4 },
  { label: "Shift", key: "Shift", width: 2 },
  { label: "Bksp", key: "Backspace", width: 1.5 },
  { label: "Esc", key: "Escape", width: 1 },
];

export default function KeyboardMapPanel() {
  const machineId = useEditorStore((s) => s.machineId);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());

  // Track pressed keys globally
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      setPressedKeys((prev) => new Set([...prev, e.key.toUpperCase()]));
    };
    const handleUp = (e: KeyboardEvent) => {
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.delete(e.key.toUpperCase());
        return next;
      });
    };
    window.addEventListener("keydown", handleDown);
    window.addEventListener("keyup", handleUp);
    return () => {
      window.removeEventListener("keydown", handleDown);
      window.removeEventListener("keyup", handleUp);
    };
  }, []);

  const isPressed = useCallback((key: string) => pressedKeys.has(key.toUpperCase()), [pressedKeys]);

  return (
    <div className="h-full flex flex-col items-center justify-center bg-[#1a1a2e] p-4 gap-3">
      <div className="text-[10px] text-gray-500 uppercase tracking-wider">
        Keyboard Layout — {machineId}
      </div>

      {/* Main key rows */}
      <div className="flex flex-col gap-1">
        {KEYBOARD_ROWS.map((row, ri) => (
          <div key={ri} className="flex gap-1 justify-center" style={{ marginLeft: ri * 8 }}>
            {row.map((key) => (
              <div
                key={key}
                className={`w-8 h-8 flex items-center justify-center rounded border text-xs font-mono select-none transition-colors ${
                  isPressed(key)
                    ? "bg-blue-600 border-blue-400 text-white"
                    : "bg-[#2a2a4a] border-[#3a3a5a] text-gray-300 hover:bg-[#3a3a5a]"
                }`}
              >
                {key}
              </div>
            ))}
          </div>
        ))}

        {/* Special keys row */}
        <div className="flex gap-1 justify-center mt-1">
          {SPECIAL_KEYS.map((sk) => (
            <div
              key={sk.label}
              className={`h-8 flex items-center justify-center rounded border text-[10px] font-mono select-none transition-colors ${
                isPressed(sk.key.toUpperCase())
                  ? "bg-blue-600 border-blue-400 text-white"
                  : "bg-[#2a2a4a] border-[#3a3a5a] text-gray-400 hover:bg-[#3a3a5a]"
              }`}
              style={{ width: sk.width * 32 + (sk.width - 1) * 4 }}
            >
              {sk.label}
            </div>
          ))}
        </div>
      </div>

      <div className="text-[9px] text-gray-600 text-center max-w-xs">
        Press keys to see which ones are mapped to the emulated machine.
        Keys light up when pressed.
      </div>
    </div>
  );
}
