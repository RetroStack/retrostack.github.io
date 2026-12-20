import { parseNumOrNull } from "@/tools/ide/lib/parse-num";
import { getRegisterValue } from "./register-value";

export interface ConditionResult {
  result: boolean;
  error?: string;
}

/**
 * Evaluate a breakpoint condition against CPU state.
 * Format: "REGISTER OP VALUE" e.g. "A = 0xFF", "HL >= 0x4000". Equals is written = or ==.
 * Returns { result, error? } — on parse error, result is false with an error message.
 */
export function evaluateCondition(
  condition: string,
  cpuState: Record<string, unknown>
): ConditionResult {
  const trimmed = condition.trim();
  if (!trimmed) return { result: true };

  const match = trimmed.match(
    /^([a-zA-Z][a-zA-Z0-9_']{0,4})\s*(!=|<=|>=|==|=|<|>)\s*(.+)$/
  );
  if (!match) return { result: false, error: `Invalid condition: ${trimmed}` };

  const [, regName, op, valueStr] = match;
  const register = getRegisterValue(regName, cpuState);
  if (register === null) return { result: false, error: `Unknown register: ${regName}` };
  const regValue = register.value;

  const targetValue = parseNumOrNull(valueStr.trim());
  if (targetValue === null) return { result: false, error: `Invalid value: ${valueStr.trim()}` };

  switch (op) {
    case "=":
    case "==": return { result: regValue === targetValue };
    case "!=": return { result: regValue !== targetValue };
    case "<":  return { result: regValue < targetValue };
    case ">":  return { result: regValue > targetValue };
    case "<=": return { result: regValue <= targetValue };
    case ">=": return { result: regValue >= targetValue };
    default:   return { result: false, error: `Invalid operator: ${op}` };
  }
}

