"use client";

/**
 * The question "Add/Edit Conditional Breakpoint" asks: under which condition
 * the breakpoint on this line stops the machine. Asked in the app, where the
 * browser's own prompt box used to be.
 */

import TextPromptModal from "@/tools/ide/components/ui/TextPromptModal";
import { useDebuggerStore } from "@/tools/ide/store/debugger-store";

export interface BreakpointConditionPromptProps {
  /** The source line, counted from 1 */
  line: number;
  onClose: () => void;
}

export function BreakpointConditionPrompt({ line, onClose }: BreakpointConditionPromptProps) {
  // As it stood when the question was asked: the answer is applied to what is there by then.
  const current = useDebuggerStore.getState().breakpoints.find((bp) => bp.line === line)?.condition ?? "";

  const apply = (condition: string) => {
    const debug = useDebuggerStore.getState();
    // An empty answer is an answer: it clears the condition of a breakpoint that
    // is there, and puts a plain one on a line that has none.
    if (debug.breakpoints.some((bp) => bp.line === line)) debug.setConditionAtLine(line, condition);
    else debug.addBreakpointAtLine(line, condition || undefined);
  };

  return (
    <TextPromptModal
      title="Breakpoint Condition"
      label="Condition (e.g. A = 0xFF, HL >= 0x4000, B != 0)"
      initialValue={current}
      allowEmpty
      onConfirm={apply}
      onClose={onClose}
    />
  );
}
