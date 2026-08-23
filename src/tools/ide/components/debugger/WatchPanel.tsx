"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import type { WatchEntry } from "@/tools/ide/store/debugger-store";

function WatchRow({ entry, onRemove }: { entry: WatchEntry; onRemove: (id: string) => void }) {
  const changed = entry.value !== entry.prevValue && entry.prevValue !== "";
  const [flash, setFlash] = useState(false);
  // Arm the flash as the value changes (previous-value pattern, during render); the
  // effect below only disarms it 600ms later.
  const [seenValue, setSeenValue] = useState(entry.value);
  if (entry.value !== seenValue) {
    setSeenValue(entry.value);
    if (changed) setFlash(true);
  }

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 600);
    return () => clearTimeout(t);
  }, [flash, entry.value]);

  return (
    <div className="flex items-center gap-1 px-2 py-0.5 hover:bg-white/5 group text-xs font-mono">
      <span className="text-blue-400 w-16 truncate shrink-0" title={entry.label}>
        {entry.label}
      </span>
      <span className="text-gray-500 w-20 truncate shrink-0" title={entry.expr}>
        {entry.expr !== entry.label ? entry.expr : ""}
      </span>
      <span
        className={`flex-1 text-right ${
          flash ? "text-green-400" : "text-yellow-300"
        } transition-colors duration-300`}
      >
        {entry.value || "—"}
      </span>
      {entry.prevValue && entry.prevValue !== entry.value && (
        <span className="text-gray-600 text-[10px] w-12 text-right shrink-0" title="Previous">
          {entry.prevValue}
        </span>
      )}
      <button
        onClick={() => onRemove(entry.id)}
        className="opacity-0 group-hover:opacity-100 text-gray-600 hover:text-red-400 ml-1 shrink-0"
        title="Remove"
      >
        ×
      </button>
    </div>
  );
}

export default function WatchPanel() {
  const watchExpressions = useDebuggerStore((s) => s.watchExpressions);
  const addWatch = useDebuggerStore((s) => s.addWatch);
  const removeWatch = useDebuggerStore((s) => s.removeWatch);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const handleAdd = useCallback(() => {
    const expr = input.trim();
    if (!expr) return;
    addWatch(expr);
    setInput("");
    inputRef.current?.focus();
  }, [input, addWatch]);

  return (
    <div className="h-full flex flex-col bg-[#1a1a2e] overflow-hidden">
      {/* Watch list */}
      <div className="flex-1 overflow-y-auto">
        {watchExpressions.length === 0 && (
          <div className="px-3 py-4 text-xs text-gray-500 italic">
            Add watch expressions like <code className="text-gray-400">A</code>,{" "}
            <code className="text-gray-400">$4000</code>,{" "}
            <code className="text-gray-400">(HL)</code>,{" "}
            <code className="text-gray-400">w$4000</code>,{" "}
            <code className="text-gray-400">$4000-$400F</code>
          </div>
        )}
        {watchExpressions.map((entry) => (
          <WatchRow key={entry.id} entry={entry} onRemove={removeWatch} />
        ))}
      </div>

      {/* Add input */}
      <div className="flex items-center gap-1 px-2 py-1 border-t border-[#2a2a4a]">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
          placeholder="Expression..."
          className="flex-1 bg-[#0a0a1a] text-gray-200 text-xs font-mono px-2 py-1 rounded border border-[#3a3a5a] outline-none focus:border-blue-500"
        />
        <button
          onClick={handleAdd}
          className="px-2 py-1 text-xs bg-[#2a2a4a] text-gray-300 rounded border border-[#3a3a5a] hover:bg-[#3a3a5a]"
        >
          Add
        </button>
      </div>
    </div>
  );
}
