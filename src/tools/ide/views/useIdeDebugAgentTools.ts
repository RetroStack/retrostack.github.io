/**
 * The IDE's run-control and debugger tools: run, pause and step, registers,
 * memory, disassembly, the stack, the execution trace, breakpoints and
 * watches.
 *
 * @module tools/ide/views/useIdeDebugAgentTools
 */

import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { AgentToolError } from "@/core/agent/lib/registry";
import { IDE_DEBUG_SPECS } from "@/tools/ide/lib/agent/ide/specs";
import { basicStepCommand } from "@/tools/ide/lib/basic-step";
import { speechHeldBack } from "@/tools/ide/lib/speech-activation";
import { busTransactions, callStackFrames, filterLog, inspectorRows, interruptEvents, nearestSymbol, profileLog } from "@/tools/ide/lib/debugger-views";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { getRefreshMemory, useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { actUntil, expectAnswer, hex, loadedMachine, type IdeAgentState } from "@/tools/ide/views/ideAgentState";
import { useLatest } from "@/core/hooks/useLatest";

const runState = () => useEmulatorStore.getState().runState;

/** Where the machine is now, as a control call reports it. */
function machineNow() {
  const emulator = useEmulatorStore.getState();
  return { runState: emulator.runState, pc: emulator.pc === null ? null : hex(emulator.pc), basicLine: useDebuggerStore.getState().currentBasicLine };
}

/** Rows of 16 bytes: address, hex and printable ASCII. */
function hexDump(address: number, data: Uint8Array): string[] {
  const rows: string[] = [];
  for (let i = 0; i < data.length; i += 16) {
    const row = data.subarray(i, i + 16);
    const bytes = [...row].map((b) => hex(b, 2)).join(" ");
    const ascii = [...row].map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : ".")).join("");
    rows.push(`${hex((address + i) & 0xffff)}: ${bytes.padEnd(47)}  ${ascii}`);
  }
  return rows;
}

const symbols = () => useEditorStore.getState().assemblyResult?.symbols;

export function useIdeDebugAgentTools(state: IdeAgentState): void {
  const hydrated = useEditorStore((s) => s.hydrated);
  const latest = useLatest(state);

  const readMemory = async (address: number, length: number, space?: string) => {
    const answer = expectAnswer(await latest.current.worker.request({ type: "readMemory", address, length, space }), "memoryData");
    return new Uint8Array(answer.data);
  };

  const notRunning = (what: string) => {
    if (runState() === "running") throw new AgentToolError("conflict", `The machine is running; pause it before you ${what}.`);
  };

  useAgentTools(
    IDE_DEBUG_SPECS,
    {
      ide_control: async ({ op }, ctx) => {
        loadedMachine(latest.current);
        const actions = useActionsStore.getState();
        if (!actions.onRun || !actions.send) throw new AgentToolError("conflict", "The IDE is still starting; try again.");
        switch (op) {
          case "run": {
            if (runState() === "running") break;
            const before = useEditorStore.getState().assemblyResult;
            let failed = false;
            await actUntil(ctx, "running", "the machine to start", () => {
              actions.onRun?.();
              // Run builds a stopped machine first, and does not start one that fails to build.
              const after = useEditorStore.getState().assemblyResult;
              failed = runState() === "stopped" && after !== before && after?.success === false;
            }).catch((error: unknown) => {
              if (!failed) throw error;
            });
            if (failed) throw new AgentToolError("conflict", "The program did not assemble; ide_get_build lists the errors.");
            break;
          }
          case "pause":
            if (runState() !== "running") throw new AgentToolError("conflict", "The machine is not running.");
            await actUntil(ctx, "paused", "the machine to pause", () => actions.onPause?.());
            break;
          case "step":
          case "step_over":
          case "step_out":
            notRunning("step");
            await actUntil(ctx, "paused", "the step to finish", () => (op === "step" ? actions.onStep : op === "step_over" ? actions.onStepOver : actions.onStepOut)?.());
            break;
          case "step_basic_line": {
            notRunning("step");
            const editor = useEditorStore.getState();
            if (editor.editorMode !== "basic") throw new AgentToolError("conflict", "Stepping a BASIC line needs BASIC mode.");
            const command = basicStepCommand(editor.basicDialect, useDebuggerStore.getState().basicSourceMap);
            if (!command) throw new AgentToolError("conflict", "Compile the BASIC program first, with ide_build.");
            await actUntil(ctx, "paused", "the BASIC line to finish", () => actions.send?.(command));
            break;
          }
          case "reset":
            if (runState() !== "running") throw new AgentToolError("conflict", "Reset works on a running machine; use power to start over.");
            actions.onMachineReset?.();
            break;
          case "power": {
            const wasStopped = runState() === "stopped";
            await actUntil(ctx, wasStopped ? "running" : "stopped", "the machine to power-cycle", () => actions.onPowerToggle?.());
            break;
          }
        }
        // A machine this call set running may have a voice the browser is holding back: the agent is no click.
        const started = (op === "run" || op === "power") && runState() === "running";
        return { ...machineNow(), ...(started ? speechHeldBack(useEditorStore.getState().machineId) : null) };
      },

      ide_set_register: async ({ register, value }, ctx) => {
        notRunning("set a register");
        const name = register.toLowerCase();
        if (!Object.hasOwn(useEmulatorStore.getState().cpuState, name)) {
          throw new AgentToolError("not-found", `There is no register ${register}; ide_get_state lists them.`);
        }
        // A Z80's interrupt mode. The CPU refuses any other, and the wait below would be for a change that does not come.
        if (name === "im" && value > 2) throw new AgentToolError("invalid-input", "The interrupt mode is 0, 1 or 2.");
        // As CPU State's edit does.
        latest.current.worker.send({ type: "writeRegister", register: name, value: value & 0xffff });
        await ctx.waitFor(() => useEmulatorStore.getState().cpuState[name] === (value & 0xffff), { what: "the register to change" });
        return { register: name, value: hex(value & 0xffff) };
      },

      ide_read_memory: async ({ address, length, space, inspect }) => {
        const size = length ?? 256;
        const data = await readMemory(address, size, space);
        const result: Record<string, unknown> = { address: hex(address), length: data.length, rows: hexDump(address, data) };
        if (inspect !== undefined) {
          const offset = inspect - address;
          if (offset < 0 || offset >= data.length) throw new AgentToolError("invalid-input", "inspect must be an address in the range read.");
          result.inspect = inspectorRows(data, offset, useDebuggerStore.getState().cpuEndianness).map((row) => ({ ...row }));
        }
        return result;
      },

      ide_write_memory: async ({ address, bytes, space }) => {
        loadedMachine(latest.current);
        // As the Memory panel's edit does, in the space the call names.
        latest.current.worker.send({ type: "debugWriteMemory", address, data: bytes, space: space ?? useDebuggerStore.getState().activeAddressSpace });
        getRefreshMemory()?.();
        const after = await readMemory(address, bytes.length, space);
        return { address: hex(address), written: bytes.length, now: [...after].map((b) => hex(b, 2)).join(" ") };
      },

      ide_search_memory: async ({ pattern, from, space }) => {
        const answer = expectAnswer(await latest.current.worker.request({ type: "searchMemory", pattern, startAddress: from ?? 0, space }), "searchResult");
        return answer.found ? { found: true, address: hex(answer.address) } : { found: false };
      },

      ide_disassemble: async ({ address, count }) => {
        const pc = useEmulatorStore.getState().pc;
        const start = address ?? pc ?? 0;
        const answer = expectAnswer(await latest.current.worker.request({ type: "getDisassembly", address: start, count: count ?? 40 }), "disassembly");
        const labels = new Map<number, string>();
        for (const [label, at] of symbols() ?? []) labels.set(at, label);
        return {
          lines: answer.lines.map((line) => {
            const label = labels.get(line.address);
            const marker = line.address === pc ? ">" : " ";
            const bytes = line.bytes.map((b) => hex(b, 2)).join(" ");
            return `${marker}${hex(line.address)}  ${bytes.padEnd(11)}  ${line.mnemonic} ${line.operands}${label ? `  ; ${label}` : ""}`.trimEnd();
          }),
        };
      },

      ide_get_trace: ({ view, filter, limit }) => {
        const debug = useDebuggerStore.getState();
        const log = debug.executionLog;
        const n = limit ?? 100;
        const note = debug.executionLogEnabled ? undefined : "Execution logging is off; turn it on with ide_set_settings executionLog: true and run the machine.";
        const at = (address: number) => `${hex(address)} ${nearestSymbol(address, symbols())}`;
        switch (view) {
          case "log":
            return {
              note,
              entries: filterLog(log, filter ?? "")
                .slice(-n)
                .map((e) => `${hex(e.address)}  ${e.mnemonic} ${e.operands}  ${e.changes.map((c) => `${c.reg}=${hex(c.to)}`).join(" ")}`.trimEnd()),
            };
          case "profile": {
            const { entries, totalCycles } = profileLog(log, n);
            return { note, totalCycles, entries: entries.map((e) => ({ at: at(e.address), cycles: e.cycles, count: e.count, instruction: `${e.mnemonic} ${e.operands}`.trim() })) };
          }
          case "bus": {
            // The panel's list, as two: what was read, and what was written, each line with its cycle.
            const transactions = busTransactions(log, n);
            return {
              note,
              reads: transactions.flatMap((t) => (t.type === "R" ? [`cycle ${t.cycle}: ${hex(t.address)} = ${hex(t.value, 2)} by ${hex(t.pc)}`] : [])),
              writes: transactions.flatMap((t) => (t.type === "W" ? [`cycle ${t.cycle}: ${hex(t.address)} ${hex(t.from, 2)} -> ${hex(t.value, 2)} by ${hex(t.pc)}`] : [])),
            };
          }
          case "interrupts":
            return { note, events: interruptEvents(log, n).map((e) => `cycle ${e.cycle}: ${hex(e.address)} ${e.mnemonic} ${e.operands}`.trimEnd()) };
        }
      },

      ide_get_debugger: async ({ stackBytes }) => {
        const debug = useDebuggerStore.getState();
        const emulator = useEmulatorStore.getState();
        let stack: { address: number; value: number }[] = [];
        if (emulator.loadedMachineId) {
          const sp = Number(emulator.cpuState.sp ?? 0);
          stack = expectAnswer(await latest.current.worker.request({ type: "getStack", sp, count: stackBytes ?? 32 }), "stackData").entries;
        }
        return {
          breakpoints: debug.breakpoints.map((bp) => ({
            id: bp.id,
            kind: bp.line !== undefined ? "line" : "address",
            line: bp.line ?? null,
            address: bp.address >= 0 ? hex(bp.address) : null,
            enabled: bp.enabled,
            condition: bp.condition ?? null,
            action: bp.action ?? "pause",
            logExpression: bp.logExpression ?? null,
            hitCount: bp.hitCount ?? 0,
          })),
          watchpoints: debug.watchpoints.map((wp) => ({ id: wp.id, address: hex(wp.address), size: wp.size, access: wp.type, enabled: wp.enabled })),
          watches: debug.watchExpressions.map((w) => ({ id: w.id, expression: w.expr, value: w.value })),
          stack: stack.map((entry) => `${hex(entry.address)}: ${hex(entry.value, 2)}`),
          callStack: callStackFrames(emulator.pc, stack, debug.cpuEndianness, symbols()).map((frame) => `${hex(frame.address)} ${frame.label}`),
          basic: {
            line: debug.currentBasicLine,
            breakpoints: debug.basicBreakpoints.map((bp) => bp.lineNumber),
            variables: debug.basicVariables.map((v) => ({ name: v.name, type: v.type, value: v.value })),
          },
          memoryRegions: debug.memoryRegions,
        };
      },

      ide_edit_breakpoints: ({ op, kind, line, address, condition, access, size, action, logExpression }) => {
        const debug = useDebuggerStore.getState();
        const need = <T,>(value: T | undefined, field: string): T => {
          if (value === undefined) throw new AgentToolError("invalid-input", `A ${kind} breakpoint needs ${field}.`);
          return value;
        };
        if (kind === "watchpoint") {
          const at = need(address, "address");
          const existing = debug.watchpoints.filter((wp) => wp.address === at);
          if (op === "add") {
            if (at + (size ?? 1) > 0x10000) throw new AgentToolError("invalid-input", `${size} bytes from ${hex(at)} runs past the end of memory.`);
            debug.addWatchpoint(at, access ?? "write", size);
          } else if (op === "set_condition") throw new AgentToolError("invalid-input", "Watchpoints have no condition.");
          else if (op === "set_action") throw new AgentToolError("invalid-input", "Watchpoints always pause.");
          else {
            if (!existing.length) throw new AgentToolError("not-found", `There is no watchpoint at ${hex(at)}.`);
            for (const wp of existing) {
              if (op === "remove") debug.removeWatchpoint(wp.id);
              else debug.setWatchpointEnabled(wp.id, op === "enable");
            }
          }
          return { watchpoints: useDebuggerStore.getState().watchpoints.map((wp) => ({ address: hex(wp.address), size: wp.size, access: wp.type, enabled: wp.enabled })) };
        }
        if (kind === "basic_line") {
          const at = need(line, "line");
          if (op !== "add" && op !== "remove") throw new AgentToolError("invalid-input", "BASIC breakpoints can only be added or removed.");
          const has = debug.basicBreakpoints.some((bp) => bp.lineNumber === at);
          // The BASIC Debug gutter toggles; add and remove each toggle only when it changes something.
          if ((op === "add") !== has) debug.toggleBasicBreakpoint(at);
          return { basicBreakpoints: useDebuggerStore.getState().basicBreakpoints.map((bp) => bp.lineNumber) };
        }
        const onLine = kind === "line";
        const target = onLine ? need(line, "line") : need(address, "address");
        const find = () => useDebuggerStore.getState().breakpoints.find((bp) => (onLine ? bp.line === target : bp.address === target && bp.line === undefined));
        if (op === "add") {
          if (onLine) debug.addBreakpointAtLine(target, condition);
          else debug.addBreakpointAtAddress(target, condition);
        } else {
          const bp = find();
          if (!bp) throw new AgentToolError("not-found", `There is no breakpoint on ${onLine ? `line ${target}` : hex(target)}.`);
          if (op === "remove") {
            if (onLine) debug.removeBreakpointAtLine(target);
            else debug.removeBreakpointAtAddress(target);
          } else if (op === "set_condition") {
            if (onLine) debug.setConditionAtLine(target, condition ?? "");
            else debug.setConditionAtAddress(target, condition ?? "");
          } else if (op === "set_action") {
            if (action === undefined) throw new AgentToolError("invalid-input", "set_action needs action: pause or log.");
            debug.setBreakpointAction(bp.id, action, logExpression);
          } else {
            debug.setBreakpointEnabled(bp.id, op === "enable");
          }
        }
        const bp = find();
        return bp
          ? {
              line: bp.line ?? null,
              address: bp.address >= 0 ? hex(bp.address) : null,
              enabled: bp.enabled,
              condition: bp.condition ?? null,
              action: bp.action ?? "pause",
              logExpression: bp.logExpression ?? null,
              hitCount: bp.hitCount ?? 0,
            }
          : { removed: true };
      },

      ide_edit_watches: async ({ op, expression, id }) => {
        const debug = useDebuggerStore.getState();
        if (op === "add") {
          if (!expression) throw new AgentToolError("invalid-input", "add needs expression.");
          debug.addWatch(expression);
          // On a paused machine the watch has a value now, and the answer below carries it.
          await latest.current.worker.refreshWatches();
        } else {
          if (!id || !debug.watchExpressions.some((w) => w.id === id)) throw new AgentToolError("not-found", "remove needs the id of a watch; ide_get_debugger lists them.");
          debug.removeWatch(id);
        }
        return { watches: useDebuggerStore.getState().watchExpressions.map((w) => ({ id: w.id, expression: w.expr, value: w.value })) };
      },

      ide_evaluate: async ({ expressions }) => {
        loadedMachine(latest.current);
        const answer = expectAnswer(
          await latest.current.worker.request({ type: "evalWatchExpressions", expressions: expressions.map((expr, i) => ({ id: String(i), expr })) }),
          "watchValues",
        );
        const values = new Map(answer.values.map((v) => [v.id, v.value]));
        return { values: expressions.map((expression, i) => ({ expression, value: values.get(String(i)) ?? null })) };
      },
    },
    { ready: hydrated && state.machineConfig !== null },
  );
}
