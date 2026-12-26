import { create } from "zustand";
import type { Breakpoint } from "@/tools/ide/lib/core/debugger/breakpoints";
import type { Watchpoint } from "@/tools/ide/lib/core/debugger/watchpoints";
import { EXECUTION_LOG_CAP } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { MemoryRegion, AddressSpace, ExecutionLogEntry } from "@/tools/ide/lib/core/emulator/worker/protocol";
import type { BasicSourceMapEntry, BasicVariable } from "@/tools/ide/lib/types/basic";
import { builtAddressOfLine } from "@/tools/ide/lib/breakpoint-lines";
import { newId } from "@/core/lib/id";

export type { MemoryRegion, AddressSpace, ExecutionLogEntry };

export interface WatchEntry {
  id: string;
  label: string;
  expr: string;
  value: string;
  prevValue: string;
}

interface DebuggerState {
  /** Active breakpoints */
  breakpoints: Breakpoint[];
  /** Active watchpoints */
  watchpoints: Watchpoint[];
  /** Memory view start address */
  memoryViewAddress: number;
  /** How many bytes to show in the memory view */
  memoryViewSize: number;
  /** Memory view data */
  memoryData: Uint8Array | null;
  /** Memory regions from the loaded machine */
  memoryRegions: MemoryRegion[];
  /** Custom/system-defined named memory regions */
  namedRegions: { label: string; address: number }[];
  /** Available address spaces for current machine */
  addressSpaces: AddressSpace[];
  /** Currently selected address space */
  activeAddressSpace: string;
  /** Disassembly around PC */
  disassembly: DisassemblyLine[];
  /** Stack view */
  stackData: { address: number; value: number }[];
  /** CPU's native byte order */
  cpuEndianness: "little" | "big";
  /** Track PC — centralized toggle for disassembly + memory panels */
  trackPC: boolean;
  /** Execution log entries (max EXECUTION_LOG_CAP) */
  executionLog: ExecutionLogEntry[];
  /** Whether execution logging is enabled */
  executionLogEnabled: boolean;

  // BASIC debug state
  /** Source map from last BASIC compilation */
  basicSourceMap: BasicSourceMapEntry[] | null;
  /** Current BASIC line number (when paused in BASIC stepping) */
  currentBasicLine: number | null;
  /** BASIC variables read from interpreter's variable table */
  basicVariables: BasicVariable[];
  /** BASIC line breakpoints */
  basicBreakpoints: { lineNumber: number; enabled: boolean }[];
  /** Which debug panel is currently focused (for context-aware stepping) */
  activeDebugPanel: string | null;

  /** Watch expressions */
  watchExpressions: WatchEntry[];

  // Actions
  addWatch: (expr: string, label?: string) => void;
  removeWatch: (id: string) => void;
  updateWatchValues: (values: { id: string; value: string }[]) => void;
  setBreakpoints: (bps: Breakpoint[]) => void;
  addBreakpointAtLine: (line: number, condition?: string) => void;
  removeBreakpointAtLine: (line: number) => void;
  toggleBreakpointAtLine: (line: number) => void;
  setConditionAtLine: (line: number, condition: string) => void;
  addBreakpointAtAddress: (address: number, condition?: string) => void;
  removeBreakpointAtAddress: (address: number) => void;
  toggleBreakpointAtAddress: (address: number) => void;
  setConditionAtAddress: (address: number, condition: string) => void;
  /**
   * What a mark on an address does: remove every breakpoint that stands
   * there, whether it was set there or on a source line that resolved to it,
   * and add one by address when none does.
   */
  toggleBreakpointsAt: (address: number) => void;
  /** Set the condition of every breakpoint that stands at `address`. */
  setConditionAt: (address: number, condition: string) => void;
  /** Re-resolve all breakpoint addresses from a sourceMap */
  resolveAddresses: (lineToAddress: Map<number, number>) => void;
  setWatchpoints: (wps: Watchpoint[]) => void;
  /** Enable or disable a breakpoint, keeping it in the list. */
  setBreakpointEnabled: (id: string, enabled: boolean) => void;
  /** Whether reaching the breakpoint pauses, or logs the expression to the execution log and carries on. */
  setBreakpointAction: (id: string, action: "pause" | "log", logExpression?: string) => void;
  /** How often each breakpoint's address has been reached, as the machine counts it. */
  setBreakpointHits: (hits: { address: number; count: number }[]) => void;
  /** Watch `size` bytes from the address: one, unless more are asked for. */
  addWatchpoint: (address: number, type: Watchpoint["type"], size?: number) => void;
  setWatchpointEnabled: (id: string, enabled: boolean) => void;
  removeWatchpoint: (id: string) => void;
  setMemoryViewAddress: (addr: number) => void;
  setMemoryData: (data: Uint8Array) => void;
  setDisassembly: (lines: DisassemblyLine[]) => void;
  setStackData: (data: { address: number; value: number }[]) => void;
  setCpuEndianness: (endianness: "little" | "big") => void;
  setMemoryViewSize: (size: number) => void;
  setMemoryRegions: (regions: MemoryRegion[]) => void;
  setNamedRegions: (regions: { label: string; address: number }[]) => void;
  setAddressSpaces: (spaces: AddressSpace[]) => void;
  setActiveAddressSpace: (id: string) => void;
  setTrackPC: (enabled: boolean) => void;
  setExecutionLog: (entries: ExecutionLogEntry[]) => void;
  appendExecutionLog: (entries: ExecutionLogEntry[]) => void;
  setExecutionLogEnabled: (enabled: boolean) => void;
  // BASIC debug actions
  setBasicSourceMap: (map: BasicSourceMapEntry[] | null) => void;
  setCurrentBasicLine: (line: number | null) => void;
  setBasicVariables: (vars: BasicVariable[]) => void;
  toggleBasicBreakpoint: (lineNumber: number) => void;
  setActiveDebugPanel: (panelId: string | null) => void;
  /**
   * Drop the views read out of the machine that is being replaced.
   *
   * Breakpoints, watchpoints, watch expressions and the memory view address are
   * the user's, not the machine's, and stay.
   */
  clearMachineState: () => void;
  /** Reset debug state when switching machines */
  resetForNewMachine: () => void;
}

export interface DisassemblyLine {
  address: number;
  bytes: number[];
  mnemonic: string;
  operands: string;
  isCurrentPC: boolean;
  hasBreakpoint: boolean;
}

/**
 * What stands at each address, for the panels that mark addresses: "on" where
 * a breakpoint will stop the machine, "off" where the only ones are switched
 * off. A breakpoint set on a source line stands where its line assembled.
 * The marks, the menus and `toggleBreakpointsAt` all go by this, so what a
 * mark offers is what its click does.
 */
export function breakpointMarks(breakpoints: readonly Breakpoint[]): Map<number, "on" | "off"> {
  const marks = new Map<number, "on" | "off">();
  for (const bp of breakpoints) {
    if (bp.address < 0) continue;
    if (bp.enabled || !marks.has(bp.address)) marks.set(bp.address, bp.enabled ? "on" : "off");
  }
  return marks;
}

export const useDebuggerStore = create<DebuggerState>((set) => ({
  breakpoints: [],
  watchpoints: [],
  memoryViewAddress: 0,
  memoryViewSize: 256,
  memoryData: null,
  memoryRegions: [],
  namedRegions: [],
  addressSpaces: [],
  activeAddressSpace: "memory",
  disassembly: [],
  stackData: [],
  cpuEndianness: "little",
  trackPC: true,
  executionLog: [],
  executionLogEnabled: false,
  basicSourceMap: null,
  currentBasicLine: null,
  basicVariables: [],
  basicBreakpoints: [],
  activeDebugPanel: null,
  watchExpressions: [],

  addWatch: (expr, label) =>
    set((s) => ({
      watchExpressions: [
        ...s.watchExpressions,
        { id: newId(), label: label ?? expr, expr, value: "", prevValue: "" },
      ],
    })),
  removeWatch: (id) =>
    set((s) => ({ watchExpressions: s.watchExpressions.filter((w) => w.id !== id) })),
  updateWatchValues: (values) =>
    set((s) => {
      const map = new Map(values.map((v) => [v.id, v.value]));
      return {
        watchExpressions: s.watchExpressions.map((w) => {
          const newVal = map.get(w.id);
          if (newVal === undefined) return w;
          return { ...w, prevValue: w.value, value: newVal };
        }),
      };
    }),

  setBreakpoints: (breakpoints) => set({ breakpoints }),
  addBreakpointAtLine: (line, condition) =>
    set((state) => {
      if (state.breakpoints.some((bp) => bp.line === line)) return state;
      const bp: Breakpoint = {
        id: `bp-${Date.now()}-${line}`,
        // Where the line is in the program built last. With no address the
        // machine is never told of the breakpoint: that was every one added
        // after a build, until the next build.
        address: builtAddressOfLine(line),
        line,
        enabled: true,
        condition,
        hitCount: 0,
      };
      return { breakpoints: [...state.breakpoints, bp] };
    }),
  removeBreakpointAtLine: (line) =>
    set((state) => ({
      breakpoints: state.breakpoints.filter((bp) => bp.line !== line),
    })),
  toggleBreakpointAtLine: (line) =>
    set((state) => {
      const existing = state.breakpoints.find((bp) => bp.line === line);
      if (existing) {
        return {
          breakpoints: state.breakpoints.filter((bp) => bp.line !== line),
        };
      }
      const bp: Breakpoint = {
        id: `bp-${Date.now()}-${line}`,
        address: builtAddressOfLine(line),
        line,
        enabled: true,
        hitCount: 0,
      };
      return { breakpoints: [...state.breakpoints, bp] };
    }),
  setConditionAtLine: (line, condition) =>
    set((state) => ({
      breakpoints: state.breakpoints.map((bp) =>
        bp.line === line ? { ...bp, condition } : bp
      ),
    })),
  addBreakpointAtAddress: (address, condition) =>
    set((state) => {
      if (state.breakpoints.some((bp) => bp.address === address && bp.line === undefined)) return state;
      const bp: Breakpoint = {
        id: `bp-addr-${Date.now()}-${address}`,
        address,
        enabled: true,
        condition,
        hitCount: 0,
      };
      return { breakpoints: [...state.breakpoints, bp] };
    }),
  removeBreakpointAtAddress: (address) =>
    set((state) => ({
      breakpoints: state.breakpoints.filter(
        (bp) => !(bp.address === address && bp.line === undefined)
      ),
    })),
  toggleBreakpointAtAddress: (address) =>
    set((state) => {
      const existing = state.breakpoints.find(
        (bp) => bp.address === address && bp.line === undefined
      );
      if (existing) {
        return {
          breakpoints: state.breakpoints.filter((bp) => bp !== existing),
        };
      }
      const bp: Breakpoint = {
        id: `bp-addr-${Date.now()}-${address}`,
        address,
        enabled: true,
        hitCount: 0,
      };
      return { breakpoints: [...state.breakpoints, bp] };
    }),
  setConditionAtAddress: (address, condition) =>
    set((state) => ({
      breakpoints: state.breakpoints.map((bp) =>
        bp.address === address && bp.line === undefined ? { ...bp, condition } : bp
      ),
    })),
  toggleBreakpointsAt: (address) =>
    set((state) => {
      if (state.breakpoints.some((bp) => bp.address === address)) {
        return { breakpoints: state.breakpoints.filter((bp) => bp.address !== address) };
      }
      return { breakpoints: [...state.breakpoints, { id: `bp-addr-${Date.now()}-${address}`, address, enabled: true, hitCount: 0 }] };
    }),
  setConditionAt: (address, condition) =>
    set((state) => ({
      breakpoints: state.breakpoints.map((bp) => (bp.address === address ? { ...bp, condition } : bp)),
    })),
  resolveAddresses: (lineToAddress) =>
    set((state) => ({
      breakpoints: state.breakpoints.map((bp) =>
        bp.line !== undefined
          ? { ...bp, address: lineToAddress.get(bp.line) ?? -1 }
          : bp
      ),
    })),
  setWatchpoints: (watchpoints) => set({ watchpoints }),
  setBreakpointEnabled: (id, enabled) =>
    set((state) => ({
      breakpoints: state.breakpoints.map((b) => (b.id === id ? { ...b, enabled } : b)),
    })),
  setBreakpointAction: (id, action, logExpression) =>
    set((state) => ({
      breakpoints: state.breakpoints.map((b) =>
        // Only a breakpoint that logs has something to log; an expression of spaces is none.
        b.id === id ? { ...b, action, logExpression: action === "log" ? logExpression?.trim() || undefined : undefined } : b,
      ),
    })),
  setBreakpointHits: (hits) =>
    set((state) => {
      const counts = new Map(hits.map((hit) => [hit.address, hit.count]));
      const countAt = (address: number) => counts.get(address) ?? 0;
      // Counts that are as they were leave the list as it is: whoever watches it has nothing new to see.
      if (state.breakpoints.every((b) => (b.hitCount ?? 0) === countAt(b.address))) return state;
      return { breakpoints: state.breakpoints.map((b) => ({ ...b, hitCount: countAt(b.address) })) };
    }),
  addWatchpoint: (address, type, size = 1) =>
    set((state) => ({
      watchpoints: [...state.watchpoints, { id: `wp${Date.now()}`, address, size, type, enabled: true }],
    })),
  setWatchpointEnabled: (id, enabled) =>
    set((state) => ({
      watchpoints: state.watchpoints.map((wp) => (wp.id === id ? { ...wp, enabled } : wp)),
    })),
  removeWatchpoint: (id) => set((state) => ({ watchpoints: state.watchpoints.filter((wp) => wp.id !== id) })),
  setMemoryViewAddress: (memoryViewAddress) => set({ memoryViewAddress }),
  setMemoryData: (memoryData) => set({ memoryData }),
  setDisassembly: (disassembly) => set({ disassembly }),
  setStackData: (stackData) => set({ stackData }),
  setCpuEndianness: (cpuEndianness) => set({ cpuEndianness }),
  setMemoryViewSize: (memoryViewSize) => set({ memoryViewSize }),
  setMemoryRegions: (memoryRegions) => set({ memoryRegions }),
  setNamedRegions: (namedRegions) => set({ namedRegions }),
  setAddressSpaces: (addressSpaces) => set({ addressSpaces }),
  setActiveAddressSpace: (activeAddressSpace) => set({ activeAddressSpace }),
  setTrackPC: (trackPC) => set({ trackPC }),
  setExecutionLog: (executionLog) => set({ executionLog }),
  appendExecutionLog: (entries) =>
    set((state) => {
      const prev = state.executionLog;
      if (prev.length + entries.length <= EXECUTION_LOG_CAP) {
        return { executionLog: prev.concat(entries) };
      }
      const combined = prev.concat(entries);
      return { executionLog: combined.slice(-EXECUTION_LOG_CAP) };
    }),
  setExecutionLogEnabled: (executionLogEnabled) => set({ executionLogEnabled }),
  // BASIC debug actions
  setBasicSourceMap: (basicSourceMap) => set({ basicSourceMap }),
  setCurrentBasicLine: (currentBasicLine) => set({ currentBasicLine }),
  setBasicVariables: (basicVariables) => set({ basicVariables }),
  toggleBasicBreakpoint: (lineNumber) =>
    set((state) => {
      const existing = state.basicBreakpoints.find((bp) => bp.lineNumber === lineNumber);
      if (existing) {
        return { basicBreakpoints: state.basicBreakpoints.filter((bp) => bp.lineNumber !== lineNumber) };
      }
      return { basicBreakpoints: [...state.basicBreakpoints, { lineNumber, enabled: true }] };
    }),
  setActiveDebugPanel: (activeDebugPanel) => set({ activeDebugPanel }),
  // Not the address spaces, the named regions or the memory map: those describe
  // the layout of the machine being *loaded*, not readings taken from the one
  // being replaced. `resetForNewMachine()` clears them when the load starts, the
  // load fills them back in, and this runs after that — so clearing them here
  // deleted the new machine's own layout and took the Memory panel's address
  // space and region pickers with it.
  clearMachineState: () =>
    set({
      memoryData: new Uint8Array(0),
      disassembly: [],
      stackData: [],
      executionLog: [],
      basicSourceMap: null,
      currentBasicLine: null,
      basicVariables: [],
    }),
  resetForNewMachine: () =>
    set({
      breakpoints: [],
      watchpoints: [],
      memoryData: null,
      memoryRegions: [],
      namedRegions: [],
      addressSpaces: [],
      activeAddressSpace: "memory",
      disassembly: [],
      stackData: [],
      executionLog: [],
      basicSourceMap: null,
      currentBasicLine: null,
      basicVariables: [],
      basicBreakpoints: [],
      watchExpressions: [],
    }),
}));

// Non-reactive callbacks — stored outside zustand to avoid render loops. (The worker's
// liveDebugInfo and executionLog switches are driven by store subscriptions in
// use-emulator-worker instead.)
let _writeMemory: ((address: number, data: number[]) => void) | null = null;
let _refreshMemory: (() => void) | null = null;

export function setWriteMemory(fn: ((address: number, data: number[]) => void) | null) {
  _writeMemory = fn;
}
export function getWriteMemory() {
  return _writeMemory;
}
export function setRefreshMemory(fn: (() => void) | null) {
  _refreshMemory = fn;
}
export function getRefreshMemory() {
  return _refreshMemory;
}

/**
 * Read bytes of the active address space from the machine itself, wherever
 * the memory panel's window is. The window holds what is on show and nothing
 * past it.
 */
let _readMemory: ((address: number, length: number) => Promise<Uint8Array>) | null = null;
export function setReadMemory(fn: ((address: number, length: number) => Promise<Uint8Array>) | null) {
  _readMemory = fn;
}
export function getReadMemory() {
  return _readMemory;
}
