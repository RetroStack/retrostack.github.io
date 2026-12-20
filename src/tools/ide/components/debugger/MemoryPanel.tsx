"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { breakpointMarks, useDebuggerStore, getReadMemory, getWriteMemory, getRefreshMemory } from "@/tools/ide/store/debugger-store";
import { hexInputHint, parseHexInput } from "@/tools/ide/lib/parse-num";
import type { AddressSpace } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { InspectIcon } from "@/tools/ide/components/ui/icons/InspectIcon";
import MemoryEditModal from "./MemoryEditModal";
import { inspectorRows } from "@/tools/ide/lib/debugger-views";
import { hexByte, hexWord } from "@/tools/ide/lib/hex";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";

interface ContextMenuState {
  x: number;
  y: number;
  address: number;
}

const BYTES_PER_ROW = 16;



export default function MemoryPanel() {
  const {
    memoryData,
    memoryViewAddress,
    setMemoryViewAddress,
    setMemoryViewSize,
    breakpoints,
    toggleBreakpointsAt,
    setConditionAt,
    cpuEndianness,
    memoryRegions,
    namedRegions,
    addressSpaces,
    activeAddressSpace,
    setActiveAddressSpace,
  } = useDebuggerStore();

  // Current address space info
  const currentSpace: AddressSpace | undefined = useMemo(
    () => addressSpaces.find((s) => s.id === activeAddressSpace),
    [addressSpaces, activeAddressSpace]
  );
  const is8bit = currentSpace?.addressBits === 8;
  const spaceSize = currentSpace?.size ?? 0x10000;
  const addrMask = is8bit ? 0xff : 0xffff;

  const marks = useMemo(() => breakpointMarks(breakpoints), [breakpoints]);

  const [inputAddr, setInputAddr] = useState("");
  const [addrRejected, setAddrRejected] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState<number | null>(null);
  const [editingAddress, setEditingAddress] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  /** The value editor: the address it is on, and the eight bytes there. */
  const [modal, setModal] = useState<{ address: number; bytes: Uint8Array } | null>(null);
  const [conditionEditAddress, setConditionEditAddress] = useState<number | null>(null);
  const [conditionValue, setConditionValue] = useState("");
  const [showInspector, setShowInspector] = useState(true);
  const [hoveredAddress, setHoveredAddress] = useState<number | null>(null);
  const [snapshot, setSnapshot] = useState<{ data: Uint8Array; address: number } | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const trackPC = useDebuggerStore((s) => s.trackPC);

  // Address formatting helper based on address space
  const hexAddr = useCallback((v: number) => {
    return is8bit ? hexByte(v) : hexWord(v);
  }, [is8bit]);

  const pc = useEmulatorStore((s) => s.pc);
  const editInputRef = useRef<HTMLInputElement>(null);
  const isCommittingRef = useRef(false);
  const conditionInputRef = useRef<HTMLInputElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const hexContainerRef = useRef<HTMLDivElement>(null);

  // Calculate how many rows fit in the available space
  const [visibleRows, setVisibleRows] = useState(16);

  useEffect(() => {
    const container = hexContainerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = entry.contentRect.height;
        // Each row is ~16px (leading-4 = 1rem = 16px at 10px font)
        const rows = Math.max(4, Math.floor(h / 16));
        setVisibleRows(rows);
        const newSize = rows * BYTES_PER_ROW;
        // Read the live store value: the observer outlives any one render's closure.
        if (newSize !== useDebuggerStore.getState().memoryViewSize) {
          setMemoryViewSize(newSize);
          const refresh = getRefreshMemory();
          if (refresh) refresh();
        }
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Request fresh memory data when view address changes
  useEffect(() => {
    const refresh = getRefreshMemory();
    if (refresh) refresh();
  }, [memoryViewAddress]);

  // Build combined regions list for the dropdown
  const allRegions = useMemo(() => {
    const items: { label: string; address: number; group: string }[] = [];
    // Named system regions
    for (const r of namedRegions) {
      items.push({ label: r.label, address: r.address, group: "System" });
    }
    // Component regions
    for (const r of memoryRegions) {
      items.push({
        label: `${r.id} [${r.type.toUpperCase()}]`,
        address: r.start,
        group: "Components",
      });
    }
    return items;
  }, [namedRegions, memoryRegions]);

  const addressSpaceOptions = useMemo(
    () => addressSpaces.map((space) => ({ value: space.id, label: space.label })),
    [addressSpaces],
  );

  // Valued by index rather than by address: System and Component regions can
  // start at the same address, and the dropdown keys its rows by value.
  const regionOptions = useMemo(
    () =>
      allRegions.map((region, index) => ({
        value: String(index),
        label: `${region.label} ($${is8bit ? hexByte(region.address) : hexWord(region.address)})`,
      })),
    [allRegions, is8bit],
  );

  // --- Navigation ---
  const goToAddress = useCallback((addr: number) => {
    setMemoryViewAddress(addr & addrMask);
  }, [setMemoryViewAddress, addrMask]);

  // Auto-follow PC when tracking is enabled (skip when viewing I/O space)
  useEffect(() => {
    if (!trackPC || pc === null || is8bit) return;
    // Only move view if PC is outside the current visible range
    const viewEnd = memoryViewAddress + visibleRows * BYTES_PER_ROW;
    if (pc < memoryViewAddress || pc >= viewEnd) {
      // Center PC in the view
      const centered = Math.max(0, pc - Math.floor(visibleRows / 2) * BYTES_PER_ROW);
      goToAddress(centered & ~(BYTES_PER_ROW - 1)); // align to row
    }
  }, [trackPC, pc, is8bit]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGo = useCallback(() => {
    // An address the space does not have is refused: it used to be wrapped into one.
    const addr = parseHexInput(inputAddr, addrMask);
    setAddrRejected(addr === null);
    if (addr === null) return;
    goToAddress(addr);
    setInputAddr("");
  }, [inputAddr, goToAddress, addrMask]);

  const pageBack = useCallback(() => {
    const newAddr = Math.max(0, memoryViewAddress - (visibleRows * BYTES_PER_ROW));
    goToAddress(newAddr);
  }, [memoryViewAddress, visibleRows, goToAddress]);

  const pageForward = useCallback(() => {
    const newAddr = Math.min(spaceSize - 1, memoryViewAddress + (visibleRows * BYTES_PER_ROW));
    goToAddress(newAddr);
  }, [memoryViewAddress, visibleRows, goToAddress, spaceSize]);

  const goToStart = useCallback(() => goToAddress(0), [goToAddress]);
  const goToEnd = useCallback(() => {
    goToAddress(Math.max(0, spaceSize - visibleRows * BYTES_PER_ROW));
  }, [visibleRows, goToAddress, spaceSize]);

  // --- Inline edit ---
  const startEdit = useCallback((address: number, currentByte: number) => {
    setSelectedAddress(address);
    setEditingAddress(address);
    setEditValue(hexByte(currentByte));
  }, []);

  const commitEdit = useCallback(
    (advance: boolean) => {
      if (editingAddress === null) return;
      isCommittingRef.current = true;
      // Support ASCII input: 'A' or single printable char
      let byteVal: number | null = null;
      const asciiMatch = editValue.match(/^'(.)'$/);
      if (asciiMatch) {
        byteVal = asciiMatch[1].charCodeAt(0) & 0xff;
      } else {
        byteVal = parseHexInput(editValue, 0xff);
      }
      const wm = getWriteMemory();
      if (byteVal !== null && wm) {
        wm(editingAddress, [byteVal]);
      }
      if (advance) {
        const nextAddr = (editingAddress + 1) & addrMask;
        setEditingAddress(nextAddr);
        setSelectedAddress(nextAddr);
        if (memoryData) {
          const offset = nextAddr - memoryViewAddress;
          if (offset >= 0 && offset < memoryData.length) {
            setEditValue(hexByte(memoryData[offset]));
          } else {
            setEditValue("00");
          }
        } else {
          setEditValue("00");
        }
      } else {
        setEditingAddress(null);
      }
      requestAnimationFrame(() => { isCommittingRef.current = false; });
    },
    [editingAddress, editValue, memoryData, memoryViewAddress, addrMask]
  );

  const cancelEdit = useCallback(() => {
    setEditingAddress(null);
  }, []);

  useEffect(() => {
    if (editingAddress !== null && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingAddress]);

  useEffect(() => {
    if (conditionEditAddress !== null && conditionInputRef.current) {
      conditionInputRef.current.focus();
    }
  }, [conditionEditAddress]);

  // --- Context menu ---
  useEffect(() => {
    if (!contextMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [contextMenu]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, address: number) => {
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, address });
    },
    []
  );

  const handleMenuEditValue = useCallback(() => {
    if (!contextMenu) return;
    const address = contextMenu.address;
    setContextMenu(null);
    // The eight bytes the editor works on, from the machine. They were cut
    // from what the panel shows, with zeros for any past its end: a 16-bit
    // edit of the last byte on show wrote 00 over the one after it.
    const shown = () => {
      const offset = address - memoryViewAddress;
      return Uint8Array.from({ length: 8 }, (_, i) => memoryData?.[offset + i] ?? 0);
    };
    const read = getReadMemory();
    if (!read) return setModal({ address, bytes: shown() });
    read(address, 8).then(
      (bytes) => setModal({ address, bytes }),
      () => setModal({ address, bytes: shown() }),
    );
  }, [contextMenu, memoryData, memoryViewAddress]);

  const handleMenuToggleBreakpoint = useCallback(() => {
    if (!contextMenu) return;
    toggleBreakpointsAt(contextMenu.address);
    setContextMenu(null);
  }, [contextMenu, toggleBreakpointsAt]);

  const handleMenuEditCondition = useCallback(() => {
    if (!contextMenu) return;
    // Whichever kind stands there: one set by address, or on a line that assembled to it.
    const bp = breakpoints.find((bp) => bp.address === contextMenu.address);
    setConditionEditAddress(contextMenu.address);
    setConditionValue(bp?.condition ?? "");
    setContextMenu(null);
  }, [contextMenu, breakpoints]);

  const handleConditionSubmit = useCallback(() => {
    if (conditionEditAddress === null) return;
    setConditionAt(conditionEditAddress, conditionValue);
    setConditionEditAddress(null);
  }, [conditionEditAddress, conditionValue, setConditionAt]);

  const handleModalWrite = useCallback(
    (address: number, data: number[]) => {
      const wm = getWriteMemory();
      if (wm) wm(address, data);
    },
    []
  );

  const rowCount = memoryData
    ? Math.min(Math.ceil(memoryData.length / BYTES_PER_ROW), visibleRows)
    : 0;

  // Which memory region is the current view in?
  const currentRegionLabel = useMemo(() => {
    for (const r of memoryRegions) {
      if (memoryViewAddress >= r.start && memoryViewAddress < r.start + r.size) {
        return r.label;
      }
    }
    return null;
  }, [memoryViewAddress, memoryRegions]);

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center gap-1 px-2 py-1 border-b border-retro-grid/50 shrink-0 flex-wrap">
        {/* Address space dropdown */}
        {addressSpaces.length > 1 && (
          <SingleSelectDropdown
            value={activeAddressSpace}
            onChange={(spaceId) => {
              setActiveAddressSpace(spaceId);
              setMemoryViewAddress(0);
              // Refresh memory for the new space
              setTimeout(() => {
                const refresh = getRefreshMemory();
                if (refresh) refresh();
              }, 0);
            }}
            options={addressSpaceOptions}
            preserveOrder
            ariaLabel="Address space"
            className="w-[110px]"
          />
        )}

        {/* Region dropdown */}
        {allRegions.length > 0 && activeAddressSpace === "memory" && (
          <SingleSelectDropdown
            value=""
            onChange={(index) => {
              const region = allRegions[Number(index)];
              if (region) goToAddress(region.address);
            }}
            options={regionOptions}
            preserveOrder
            placeholder="Regions..."
            ariaLabel="Jump to a memory region"
            className="w-[130px]"
          />
        )}

        {/* Address input */}
        <input
          type="text"
          value={inputAddr}
          onChange={(e) => {
            setInputAddr(e.target.value);
            setAddrRejected(false);
          }}
          onKeyDown={(e) => e.key === "Enter" && handleGo()}
          placeholder="Addr"
          aria-label="Memory address (hex)"
          aria-invalid={addrRejected || undefined}
          className="bg-retro-grid/30 text-text-primary border border-retro-grid/50 rounded px-1 py-0.5 text-[10px] w-16 font-mono"
        />
        <button
          onClick={handleGo}
          className="px-1.5 py-0.5 bg-retro-grid/50 text-text-secondary rounded text-[10px] hover:bg-retro-grid"
          title="Go to address"
        >
          Go
        </button>

        <div className="w-px h-3 bg-retro-grid/50 mx-0.5" />

        {/* Paging buttons */}
        <button onClick={goToStart} className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary" title="Go to $0000">
          ⏮
        </button>
        <button onClick={pageBack} className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary" title="Page back">
          ◀
        </button>
        <span className="text-[10px] font-mono text-text-muted min-w-[36px] text-center">
          ${hexAddr(memoryViewAddress)}
        </span>
        <button onClick={pageForward} className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary" title="Page forward">
          ▶
        </button>
        <button onClick={goToEnd} className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary" title="Go to end">
          ⏭
        </button>

        <div className="w-px h-3 bg-retro-grid/50 mx-0.5" />

        {/* Search */}
        <input
          type="text"
          placeholder="Search hex..."
          className="bg-retro-grid/30 text-text-primary border border-retro-grid/50 rounded px-1 py-0.5 text-[10px] w-20 font-mono"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              const val = (e.target as HTMLInputElement).value.trim();
              // Every byte, or no search: one that could not be read used to be left out, and the rest searched for.
              const bytes = val.split(/[\s,]+/).map((s) => parseHexInput(s, 0xff));
              if (bytes.every((byte): byte is number => byte !== null)) {
                const send = useActionsStore.getState().send;
                if (send) send({ type: "searchMemory", pattern: bytes, startAddress: memoryViewAddress, space: activeAddressSpace });
              }
            }
          }}
        />

        <div className="flex-1" />

        {/* Snapshot/Diff */}
        <button
          onClick={() => {
            if (memoryData) setSnapshot({ data: new Uint8Array(memoryData), address: memoryViewAddress });
          }}
          className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50 hover:text-text-primary"
          title="Take memory snapshot"
        >
          Snap
        </button>
        {snapshot && (
          <>
            <button
              onClick={() => setShowDiff(!showDiff)}
              className={`px-1 py-0.5 rounded text-[10px] ${showDiff ? "bg-status-warn/25 text-status-warn" : "bg-retro-grid/30 text-text-muted hover:bg-retro-grid/50"}`}
              title="Toggle diff view"
            >
              Diff
            </button>
            <button
              onClick={() => { setSnapshot(null); setShowDiff(false); }}
              className="px-1 py-0.5 bg-retro-grid/30 text-text-muted rounded text-[10px] hover:bg-retro-grid/50"
              title="Clear snapshot"
            >
              ×
            </button>
          </>
        )}

        {/* Inspector toggle */}
        <button
          onClick={() => setShowInspector((s) => !s)}
          className={`w-5 h-5 flex items-center justify-center rounded ${showInspector ? "bg-retro-cyan/30 text-white" : "bg-retro-grid/30 text-text-muted hover:bg-retro-grid/50"}`}
          title="Toggle value inspector"
        >
          <InspectIcon />
        </button>
      </div>
      {addrRejected && <p role="alert" className="px-2 py-0.5 text-[10px] text-status-error shrink-0">{hexInputHint(addrMask)}</p>}

      {/* Region indicator */}
      {currentRegionLabel && (
        <div className="px-2 py-0.5 text-[9px] text-text-muted bg-retro-navy/30 border-b border-retro-grid/50 shrink-0">
          {currentRegionLabel}
        </div>
      )}

      {/* Hex dump - fills available space */}
      <div ref={hexContainerRef} className="flex-1 min-h-0 overflow-hidden font-mono text-[10px] leading-4 px-2 py-1">
        {memoryData && rowCount > 0 ? (
          Array.from({ length: rowCount }, (_, row) => {
            const addr = memoryViewAddress + row * BYTES_PER_ROW;
            const byteElements: React.ReactNode[] = [];
            const asciiElements: React.ReactNode[] = [];
            for (let col = 0; col < BYTES_PER_ROW; col++) {
              const offset = row * BYTES_PER_ROW + col;
              if (offset < memoryData.length) {
                const b = memoryData[offset];
                const byteAddr = (addr + col) & addrMask;
                const mark = marks.get(byteAddr);
                const isSelected = selectedAddress === byteAddr;
                const isPC = pc !== null && byteAddr === pc;
                const isHovered = hoveredAddress === byteAddr;
                const asciiChar = b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".";

                const isEditing = editingAddress === byteAddr;

                // Check diff against snapshot
                const isDiffed = showDiff && snapshot && (() => {
                  const snapOffset = byteAddr - snapshot.address;
                  return snapOffset >= 0 && snapOffset < snapshot.data.length && snapshot.data[snapOffset] !== b;
                })();

                const hexClass = mark === "on"
                  ? "bg-status-error/20 text-status-error"
                  : mark === "off"
                  ? "outline outline-1 outline-status-error/50 text-status-error"
                  : isPC
                  ? "bg-status-warn/15 text-status-warn"
                  : isDiffed
                  ? "bg-status-warn/20 text-status-warn"
                  : isSelected
                  ? "bg-status-info/15 text-status-info"
                  : isHovered
                  ? "bg-retro-grid/30 text-text-primary"
                  : "text-text-secondary hover:bg-retro-grid/30";

                const asciiClass = mark === "on"
                  ? "text-status-error"
                  : isPC
                  ? "text-status-warn"
                  : isSelected
                  ? "text-status-info bg-status-info/15"
                  : isHovered
                  ? "text-text-primary bg-retro-grid/30"
                  : "text-text-muted hover:text-text-secondary hover:bg-retro-grid/30";

                byteElements.push(
                  isEditing ? (
                    <input
                      key={col}
                      ref={editInputRef}
                      type="text"
                      value={editValue}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw.startsWith("'")) {
                          setEditValue(raw.slice(0, 3));
                        } else {
                          setEditValue(raw.replace(/[^0-9a-fA-F]/g, "").slice(0, 2));
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitEdit(true);
                        } else if (e.key === "Tab") {
                          e.preventDefault();
                          commitEdit(true);
                        } else if (e.key === "Escape") {
                          cancelEdit();
                        }
                      }}
                      onBlur={() => { if (!isCommittingRef.current) commitEdit(false); }}
                      className="bg-status-info/25 text-status-info border border-retro-cyan/50 rounded-sm text-[10px] font-mono w-[2.4em] text-center outline-none px-0 py-0 leading-4"
                      style={{ height: "1em", lineHeight: "1em" }}
                    />
                  ) : (
                    <span
                      key={col}
                      onClick={() => startEdit(byteAddr, b)}
                      onContextMenu={(e) => handleContextMenu(e, byteAddr)}
                      onMouseEnter={() => setHoveredAddress(byteAddr)}
                      onMouseLeave={() => setHoveredAddress(null)}
                      className={`cursor-pointer rounded-sm px-px ${hexClass}`}
                      title={`$${hexAddr(byteAddr)} = $${hexByte(b)} (${b})`}
                    >
                      {hexByte(b)}
                    </span>
                  )
                );
                if (col < BYTES_PER_ROW - 1) {
                  byteElements.push(
                    <span key={`s${col}`} className={col === 7 ? "text-text-secondary px-px" : "text-text-secondary"}>
                      {" "}
                    </span>
                  );
                }

                asciiElements.push(
                  <span
                    key={col}
                    onMouseEnter={() => setHoveredAddress(byteAddr)}
                    onMouseLeave={() => setHoveredAddress(null)}
                    onClick={() => { setSelectedAddress(byteAddr); }}
                    className={`cursor-pointer ${asciiClass}`}
                  >
                    {asciiChar}
                  </span>
                );
              }
            }
            return (
              <div key={addr} className="flex gap-1 whitespace-nowrap">
                <span data-memory-row-address className="text-status-info select-none">{hexAddr(addr)}:</span>
                <span className="flex">{byteElements}</span>
                <span className="ml-1 select-none">{asciiElements}</span>
              </div>
            );
          })
        ) : (
          <div className="text-text-muted italic text-xs pt-2">
            No memory data — pause the emulator to inspect memory
          </div>
        )}
      </div>

      {/* Value Inspector */}
      {showInspector && selectedAddress !== null && memoryData && (() => {
        const offset = selectedAddress - memoryViewAddress;
        if (offset < 0 || offset >= memoryData.length) return null;
        const rows = inspectorRows(memoryData, offset, cpuEndianness);
        const b = memoryData[offset];
        const charDisplay = b >= 0x20 && b < 0x7f ? `'${String.fromCharCode(b)}'` : "n/a";
        return (
          <div className="border-t border-retro-grid/50 px-2 py-1 shrink-0">
            <div className="text-[10px] font-semibold text-text-muted uppercase mb-0.5 flex items-center gap-2">
              <span>${hexAddr(selectedAddress)}</span>
              <span className="text-text-muted font-normal">char: {charDisplay}</span>
            </div>
            <table className="text-[10px] font-mono w-full">
              <thead>
                <tr className="text-text-muted">
                  <th className="text-left font-normal pr-2">Type</th>
                  <th className="text-left font-normal pr-2">Unsigned</th>
                  <th className="text-left font-normal pr-2">Signed</th>
                  <th className="text-left font-normal">ASCII</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className="text-text-secondary">
                    <td className="pr-2 text-text-muted">{r.label}</td>
                    <td className="pr-2">{r.unsigned}</td>
                    <td className="pr-2">{r.signed}</td>
                    <td className="text-text-muted">{r.ascii ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}

      {/* Condition edit inline */}
      {conditionEditAddress !== null && (
        <div className="px-2 py-1 bg-retro-navy/50 border-t border-retro-grid/50 shrink-0">
          <div className="text-[10px] text-text-muted mb-1">
            Breakpoint condition at ${hexAddr(conditionEditAddress)}:
          </div>
          <div className="flex gap-1">
            <input
              ref={conditionInputRef}
              type="text"
              value={conditionValue}
              onChange={(e) => setConditionValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConditionSubmit();
                if (e.key === "Escape") setConditionEditAddress(null);
              }}
              placeholder="e.g. A == 0xFF"
              className="bg-retro-grid/30 text-text-primary border border-retro-grid/50 rounded px-1.5 py-0.5 text-xs flex-1 font-mono"
            />
            <button
              onClick={handleConditionSubmit}
              className="px-2 py-0.5 bg-retro-cyan/20 text-text-primary rounded text-xs hover:bg-retro-cyan/30"
            >
              Set
            </button>
            <button
              onClick={() => setConditionEditAddress(null)}
              className="px-2 py-0.5 bg-retro-grid/50 text-text-secondary rounded text-xs hover:bg-retro-grid"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <div
          ref={contextMenuRef}
          className="fixed bg-retro-navy/50 border border-retro-grid/50 rounded shadow-xl py-1 z-50"
          style={{ left: contextMenu.x, top: contextMenu.y, minWidth: 180 }}
        >
          <button
            onClick={handleMenuEditValue}
            className="w-full text-left px-3 py-1.5 text-xs text-text-primary hover:bg-retro-grid/30"
          >
            Edit Value...
          </button>
          <div className="border-t border-retro-grid/50 my-0.5" />
          <button
            onClick={handleMenuToggleBreakpoint}
            className="w-full text-left px-3 py-1.5 text-xs text-text-primary hover:bg-retro-grid/30"
          >
            {marks.has(contextMenu.address)
              ? "Remove Breakpoint"
              : "Add Breakpoint"}
          </button>
          {marks.has(contextMenu.address) && (
            <button
              onClick={handleMenuEditCondition}
              className="w-full text-left px-3 py-1.5 text-xs text-text-primary hover:bg-retro-grid/30"
            >
              Edit Breakpoint Condition...
            </button>
          )}
        </div>
      )}

      {/* Memory Edit Modal */}
      {modal !== null && (
        <MemoryEditModal
          address={modal.address}
          currentBytes={modal.bytes}
          defaultEndianness={cpuEndianness}
          onWrite={handleModalWrite}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
