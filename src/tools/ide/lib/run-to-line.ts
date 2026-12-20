/**
 * Run to Cursor: run until the machine reaches a source line, once.
 */
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";

/**
 * Runs with a breakpoint on the line that is gone again at the next stop,
 * wherever the machine stops. A breakpoint the line already had is the
 * user's, and stays.
 */
export function runToLine(line: number): void {
  const onLine = () => useDebuggerStore.getState().breakpoints.find((bp) => bp.line === line);
  const had = onLine() !== undefined;
  if (!had) useDebuggerStore.getState().addBreakpointAtLine(line);
  const own = had ? undefined : onLine();
  useActionsStore.getState().onRun?.();
  if (!own) return;

  // The run starts a moment after it is asked for: wait for it, then for its end.
  let ran = false;
  const unsubscribe = useEmulatorStore.subscribe((state) => {
    if (state.runState === "running") {
      ran = true;
      return;
    }
    if (!ran) return;
    unsubscribe();
    // Only the breakpoint this run set: one the user has put on the line since is theirs.
    if (onLine()?.id === own.id) useDebuggerStore.getState().removeBreakpointAtLine(line);
  });
}
