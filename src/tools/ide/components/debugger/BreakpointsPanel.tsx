"use client";

import { useState } from "react";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { ToggleSwitch } from "@/core/components/ToggleSwitch";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { hexWord } from "@/tools/ide/lib/hex";
import { hexInputHint, parseHexInput } from "@/tools/ide/lib/parse-num";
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
  const [rejected, setRejected] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [conditionInput, setConditionInput] = useState("");
  /** Whether the breakpoint being edited logs and carries on, and what it logs. */
  const [logs, setLogs] = useState(false);
  const [logInput, setLogInput] = useState("");

  const handleAdd = () => {
    const address = parseHexInput(input, 0xffff);
    setRejected(address === null);
    if (address === null) return;
    addBreakpointAtAddress(address);
    setInput("");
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

  const handleSave = (bp: (typeof breakpoints)[0]) => {
    if (bp.line !== undefined) {
      setConditionAtLine(bp.line, conditionInput);
    } else {
      setConditionAtAddress(bp.address, conditionInput);
    }
    useDebuggerStore.getState().setBreakpointAction(bp.id, logs ? "log" : "pause", logInput);
    setEditingId(null);
  };

  return (
    <div className="p-2">
      {/* Add breakpoint input */}
      <div className="flex gap-1 mb-2">
        <input
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setRejected(false);
          }}
          onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          placeholder="Address (hex)"
          aria-label="Breakpoint address (hex)"
          aria-invalid={rejected || undefined}
          className="flex-1 bg-retro-dark border border-retro-grid/50 rounded px-1.5 py-0.5 text-[10px] font-mono text-text-primary placeholder-gray-600 focus:outline-none focus:border-retro-cyan"
        />
        <button
          onClick={handleAdd}
          className="px-1.5 py-0.5 text-[10px] bg-retro-grid/30 hover:bg-retro-grid/50 text-text-secondary rounded"
        >
          Add
        </button>
      </div>
      {rejected && <p role="alert" className="-mt-1 mb-2 text-[10px] text-status-error">{hexInputHint(0xffff)}</p>}

      {/* Breakpoint list */}
      {breakpoints.length > 0 ? (
        <div className="font-mono text-[10px] leading-5 max-h-40 overflow-auto space-y-px">
          {breakpoints.map((bp) => (
            <div
              key={bp.id}
              className="flex items-center gap-1 px-1 rounded hover:bg-retro-grid/30 group"
            >
              {/* Enable/disable toggle */}
              <button
                onClick={() => useDebuggerStore.getState().setBreakpointEnabled(bp.id, !bp.enabled)}
                className="w-4 h-4 flex items-center justify-center shrink-0"
                title={bp.enabled ? "Disable" : "Enable"}
              >
                <BreakpointDotIcon fill={bp.enabled ? "var(--status-error)" : "var(--text-muted)"} />
              </button>

              {/* Address */}
              <span className="text-status-info w-10 shrink-0">
                {bp.address >= 0
                  ? hexWord(bp.address)
                  : "----"}
              </span>

              {/* Source info */}
              <span className="text-text-muted flex-1 truncate">
                {bp.line !== undefined ? `L${bp.line}` : "addr"}
                {bp.condition && (
                  <span className="text-status-warn ml-1" title={bp.condition}>
                    {" "}if {bp.condition}
                  </span>
                )}
                {/* Logs to the Execution Log and carries on, where it would pause. */}
                {bp.action === "log" && (
                  <span className="text-status-info ml-1" title="Logs to the Execution Log and carries on">
                    {`logs${bp.logExpression ? ` ${bp.logExpression}` : ""}`}
                  </span>
                )}
              </span>

              {/* Hit count */}
              {(bp.hitCount ?? 0) > 0 && (
                <span className="text-[9px] text-text-muted bg-retro-grid/30 px-1 rounded shrink-0" title="Hit count">
                  {bp.hitCount}
                </span>
              )}

              {/* Condition and action edit */}
              <button
                onClick={() => {
                  setEditingId(editingId === bp.id ? null : bp.id);
                  setConditionInput(bp.condition ?? "");
                  setLogs(bp.action === "log");
                  setLogInput(bp.logExpression ?? "");
                }}
                className="w-5 h-5 flex items-center justify-center text-text-muted hover:text-text-secondary opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 rounded hover:bg-retro-purple/30"
                title="Edit condition and action"
              >
                <PencilIcon />
              </button>

              {/* Remove */}
              <button
                onClick={() => handleRemove(bp)}
                className="w-5 h-5 flex items-center justify-center text-text-muted hover:text-status-error opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 rounded hover:bg-retro-purple/30"
                title="Remove"
              >
                <CloseIcon />
              </button>
            </div>
          ))}

          {/* Condition and action editor */}
          {editingId && (
            <div className="px-1 mt-1 space-y-1">
              <div className="flex gap-1">
                <input
                  type="text"
                  value={conditionInput}
                  onChange={(e) => setConditionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const bp = breakpoints.find((b) => b.id === editingId);
                      if (bp) handleSave(bp);
                    }
                    if (e.key === "Escape") setEditingId(null);
                  }}
                  placeholder="Condition (e.g. A==0)"
                  aria-label="Breakpoint condition"
                  className="flex-1 bg-retro-dark border border-retro-grid/50 rounded px-1.5 py-0.5 text-[10px] font-mono text-text-primary placeholder-gray-600 focus:outline-none focus:border-retro-cyan"
                  autoFocus
                />
                <button
                  onClick={() => {
                    const bp = breakpoints.find((b) => b.id === editingId);
                    if (bp) handleSave(bp);
                  }}
                  className="px-1.5 py-0.5 text-[10px] bg-retro-grid/30 hover:bg-retro-grid/50 text-text-secondary rounded"
                >
                  OK
                </button>
              </div>
              <div className="flex items-center gap-1.5 font-sans">
                <ToggleSwitch checked={logs} onChange={setLogs} aria-label="Log and carry on" className="scale-75 origin-left" />
                <span className="text-[10px] text-text-secondary -ml-2">Log and carry on</span>
                {logs && (
                  <input
                    type="text"
                    value={logInput}
                    onChange={(e) => setLogInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const bp = breakpoints.find((b) => b.id === editingId);
                        if (bp) handleSave(bp);
                      }
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    placeholder="Expression (e.g. A)"
                    aria-label="Expression to log"
                    className="flex-1 min-w-0 bg-retro-dark border border-retro-grid/50 rounded px-1.5 py-0.5 text-[10px] font-mono text-text-primary placeholder-gray-600 focus:outline-none focus:border-retro-cyan"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-xs text-text-muted italic">No breakpoints</div>
      )}
      {/* Memory Watchpoints */}
      <div className="mt-3 pt-2 border-t border-retro-grid/50">
        <div className="text-[10px] text-text-muted uppercase mb-1">Memory Watchpoints</div>
        <WatchpointSection />
      </div>
    </div>
  );
}

function WatchpointSection() {
  const { watchpoints, addWatchpoint, removeWatchpoint, setWatchpointEnabled } = useDebuggerStore();
  const [wpInput, setWpInput] = useState("");
  const [wpSize, setWpSize] = useState("");
  /** Which of the two fields was not taken, for the line that says why. */
  const [rejected, setRejected] = useState<"address" | "size" | null>(null);
  const [wpType, setWpType] = useState<"write" | "read" | "readwrite">("write");

  const handleAddWatchpoint = () => {
    const address = parseHexInput(wpInput, 0xffff);
    if (address === null) return setRejected("address");
    // One byte unless a size is given: a count of bytes that ends inside memory.
    const size = wpSize.trim() === "" ? 1 : /^\d+$/.test(wpSize.trim()) ? Number(wpSize.trim()) : 0;
    if (size < 1 || address + size > 0x10000) return setRejected("size");
    setRejected(null);
    addWatchpoint(address, wpType, size);
    setWpInput("");
    setWpSize("");
  };

  const handleRemove = (id: string) => {
    removeWatchpoint(id);
  };

  return (
    <>
      <div className="flex gap-1 mb-1">
        <input
          type="text"
          value={wpInput}
          onChange={(e) => {
            setWpInput(e.target.value);
            setRejected(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && handleAddWatchpoint()}
          placeholder="Address (hex)"
          aria-label="Watchpoint address (hex)"
          aria-invalid={rejected === "address" || undefined}
          className="flex-1 bg-retro-dark border border-retro-grid/50 rounded px-1.5 py-0.5 text-[10px] font-mono text-text-primary placeholder-gray-600 focus:outline-none focus:border-retro-cyan"
        />
        <input
          type="text"
          inputMode="numeric"
          value={wpSize}
          onChange={(e) => {
            setWpSize(e.target.value);
            setRejected(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && handleAddWatchpoint()}
          placeholder="Bytes"
          aria-label="Watchpoint size in bytes"
          aria-invalid={rejected === "size" || undefined}
          title="How many bytes from the address to watch. One, if left empty."
          className="w-12 bg-retro-dark border border-retro-grid/50 rounded px-1.5 py-0.5 text-[10px] font-mono text-text-primary placeholder-gray-600 focus:outline-none focus:border-retro-cyan"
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
          className="px-1.5 py-0.5 text-[10px] bg-retro-grid/30 hover:bg-retro-grid/50 text-text-secondary rounded"
        >
          Add
        </button>
      </div>
      {rejected && (
        <p role="alert" className="mb-1 text-[10px] text-status-error">
          {rejected === "address" ? hexInputHint(0xffff) : "A size is a number of bytes, from 1 to what is left of memory after the address."}
        </p>
      )}
      {watchpoints.length > 0 ? (
        <div className="font-mono text-[10px] space-y-px">
          {watchpoints.map((wp) => (
            <div key={wp.id} className="flex items-center gap-1 px-1 rounded hover:bg-retro-grid/30 group">
              <button
                onClick={() => setWatchpointEnabled(wp.id, !wp.enabled)}
                className="w-4 h-4 flex items-center justify-center shrink-0"
                title={wp.enabled ? "Disable" : "Enable"}
                aria-label={`${wp.enabled ? "Disable" : "Enable"} watchpoint at ${hexWord(wp.address)}`}
              >
                <BreakpointDotIcon fill={wp.enabled ? "var(--status-warn)" : "var(--text-muted)"} />
              </button>
              <span className="text-status-info shrink-0" title={wp.size > 1 ? `${wp.size} bytes` : undefined}>
                {`${hexWord(wp.address)}${wp.size > 1 ? `-${hexWord(wp.address + wp.size - 1)}` : ""}`}
              </span>
              <span className="text-text-muted flex-1">{wp.type}</span>
              <button
                onClick={() => handleRemove(wp.id)}
                aria-label={`Remove watchpoint at ${hexWord(wp.address)}`}
                className="text-text-muted hover:text-status-error opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <CloseIcon />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-[10px] text-text-muted italic">No watchpoints</div>
      )}
    </>
  );
}
