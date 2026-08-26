"use client";

import { useState } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { hexWord } from "@/tools/ide/lib/hex";
import { BreakpointDotIcon } from "@/tools/ide/components/ui/icons/BreakpointDotIcon";
import { PencilIcon } from "@/tools/ide/components/ui/icons/PencilIcon";
import { CloseIcon } from "@/tools/ide/components/ui/icons/CloseIcon";

/** Write, read, both — in that order, which is how a reader scans them. */
const WATCHPOINT_TYPE_OPTIONS = [
  { value: "write", label: "Write" },
  { value: "read", label: "Read" },
  { value: "readwrite", label: "R/W" },
];

export default function BreakpointsPanel() {
  const {
    breakpoints,
    toggleBreakpointAtLine,
    removeBreakpointAtLine,
    setConditionAtLine,
    toggleBreakpointAtAddress,
    removeBreakpointAtAddress,
    addBreakpointAtAddress,
    setConditionAtAddress,
  } = useDebuggerStore();
  const [input, setInput] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [conditionInput, setConditionInput] = useState("");

  const handleAdd = () => {
    const trimmed = input.trim().replace(/^0x/i, "");
    const address = parseInt(trimmed, 16);
    if (!isNaN(address) && address >= 0 && address <= 0xffff) {
      addBreakpointAtAddress(address);
      setInput("");
    }
  };

  const handleToggle = (bp: (typeof breakpoints)[0]) => {
    if (bp.line !== undefined) {
      toggleBreakpointAtLine(bp.line);
    } else {
      toggleBreakpointAtAddress(bp.address);
    }
  };

  const handleRemove = (bp: (typeof breakpoints)[0]) => {
    if (bp.line !== undefined) {
      removeBreakpointAtLine(bp.line);
    } else {
      removeBreakpointAtAddress(bp.address);
    }
  };

  const handleConditionSave = (bp: (typeof breakpoints)[0]) => {
    if (bp.line !== undefined) {
      setConditionAtLine(bp.line, conditionInput);
    } else {
      setConditionAtAddress(bp.address, conditionInput);
    }
    setEditingId(null);
  };

  return (
    <div className="p-2">
      {/* Add breakpoint input */}
      <div className="flex gap-1 mb-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Address (hex)"
          className="flex-1 bg-[#0a0a1a] border border-[#2a2a4a] rounded px-1.5 py-0.5 text-[10px] font-mono text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={handleAdd}
          className="px-1.5 py-0.5 text-[10px] bg-[#2a2a4a] hover:bg-[#3a3a5a] text-gray-300 rounded"
        >
          Add
        </button>
      </div>

      {/* Breakpoint list */}
      {breakpoints.length > 0 ? (
        <div className="font-mono text-[10px] leading-5 max-h-40 overflow-auto space-y-px">
          {breakpoints.map((bp) => (
            <div
              key={bp.id}
              className="flex items-center gap-1 px-1 rounded hover:bg-[#2a2a4a] group"
            >
              {/* Enable/disable toggle */}
              <button
                onClick={() => {
                  // Toggle enabled state in-place
                  useDebuggerStore.setState((state) => ({
                    breakpoints: state.breakpoints.map((b) =>
                      b.id === bp.id ? { ...b, enabled: !b.enabled } : b
                    ),
                  }));
                }}
                className="w-4 h-4 flex items-center justify-center shrink-0"
                title={bp.enabled ? "Disable" : "Enable"}
              >
                <BreakpointDotIcon fill={bp.enabled ? "#ef4444" : "#4b5563"} />
              </button>

              {/* Address */}
              <span className="text-blue-400 w-10 shrink-0">
                {bp.address >= 0
                  ? hexWord(bp.address)
                  : "----"}
              </span>

              {/* Source info */}
              <span className="text-gray-500 flex-1 truncate">
                {bp.line !== undefined ? `L${bp.line}` : "addr"}
                {bp.condition && (
                  <span className="text-yellow-600 ml-1" title={bp.condition}>
                    {" "}if {bp.condition}
                  </span>
                )}
              </span>

              {/* Hit count */}
              {(bp.hitCount ?? 0) > 0 && (
                <span className="text-[9px] text-gray-500 bg-[#2a2a4a] px-1 rounded shrink-0" title="Hit count">
                  {bp.hitCount}
                </span>
              )}

              {/* Condition edit */}
              <button
                onClick={() => {
                  setEditingId(editingId === bp.id ? null : bp.id);
                  setConditionInput(bp.condition ?? "");
                }}
                className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-gray-300 opacity-0 group-hover:opacity-100 rounded hover:bg-white/10"
                title="Edit condition"
              >
                <PencilIcon />
              </button>

              {/* Remove */}
              <button
                onClick={() => handleRemove(bp)}
                className="w-5 h-5 flex items-center justify-center text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100 rounded hover:bg-white/10"
                title="Remove"
              >
                <CloseIcon />
              </button>
            </div>
          ))}

          {/* Condition editor */}
          {editingId && (
            <div className="flex gap-1 px-1 mt-1">
              <input
                type="text"
                value={conditionInput}
                onChange={(e) => setConditionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const bp = breakpoints.find((b) => b.id === editingId);
                    if (bp) handleConditionSave(bp);
                  }
                  if (e.key === "Escape") setEditingId(null);
                }}
                placeholder="Condition (e.g. A==0)"
                className="flex-1 bg-[#0a0a1a] border border-[#2a2a4a] rounded px-1.5 py-0.5 text-[10px] font-mono text-gray-200 placeholder-gray-600 focus:outline-none focus:border-yellow-500"
                autoFocus
              />
              <button
                onClick={() => {
                  const bp = breakpoints.find((b) => b.id === editingId);
                  if (bp) handleConditionSave(bp);
                }}
                className="px-1.5 py-0.5 text-[10px] bg-[#2a2a4a] hover:bg-[#3a3a5a] text-gray-300 rounded"
              >
                OK
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs text-gray-500 italic">No breakpoints</div>
      )}
      {/* Memory Watchpoints */}
      <div className="mt-3 pt-2 border-t border-[#2a2a4a]">
        <div className="text-[10px] text-gray-500 uppercase mb-1">Memory Watchpoints</div>
        <WatchpointSection />
      </div>
    </div>
  );
}

function WatchpointSection() {
  const { watchpoints, setWatchpoints } = useDebuggerStore();
  const [wpInput, setWpInput] = useState("");
  const [wpType, setWpType] = useState<"write" | "read" | "readwrite">("write");

  const handleAddWatchpoint = () => {
    const trimmed = wpInput.trim().replace(/^0x/i, "").replace(/^\$/, "");
    const address = parseInt(trimmed, 16);
    if (isNaN(address) || address < 0 || address > 0xffff) return;
    const id = `wp${Date.now()}`;
    setWatchpoints([...watchpoints, { id, address, size: 1, type: wpType, enabled: true }]);
    setWpInput("");
  };

  const handleRemove = (id: string) => {
    setWatchpoints(watchpoints.filter((wp) => wp.id !== id));
  };

  return (
    <>
      <div className="flex gap-1 mb-1">
        <input
          type="text"
          value={wpInput}
          onChange={(e) => setWpInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAddWatchpoint()}
          placeholder="Address"
          className="flex-1 bg-[#0a0a1a] border border-[#2a2a4a] rounded px-1.5 py-0.5 text-[10px] font-mono text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
        />
        <SingleSelectDropdown
          value={wpType}
          onChange={(type) => setWpType(type as typeof wpType)}
          options={WATCHPOINT_TYPE_OPTIONS}
          preserveOrder
          ariaLabel="Watchpoint type"
          className="w-24"
        />
        <button
          onClick={handleAddWatchpoint}
          className="px-1.5 py-0.5 text-[10px] bg-[#2a2a4a] hover:bg-[#3a3a5a] text-gray-300 rounded"
        >
          Add
        </button>
      </div>
      {watchpoints.length > 0 ? (
        <div className="font-mono text-[10px] space-y-px">
          {watchpoints.map((wp) => (
            <div key={wp.id} className="flex items-center gap-1 px-1 rounded hover:bg-[#2a2a4a] group">
              <span className="text-orange-400 w-1.5">&#9679;</span>
              <span className="text-blue-400 w-10">{hexWord(wp.address)}</span>
              <span className="text-gray-500 flex-1">{wp.type}</span>
              <button
                onClick={() => handleRemove(wp.id)}
                className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100"
              >
                <CloseIcon />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[10px] text-gray-600 italic">No watchpoints</div>
      )}
    </>
  );
}
