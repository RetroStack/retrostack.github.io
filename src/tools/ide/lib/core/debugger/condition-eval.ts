import { parseNumOrNull } from "@/tools/ide/lib/parse-num";
import { getFlagValue, getRegisterValue } from "./register-value";

export interface ConditionResult {
  result: boolean;
  error?: string;
}

/**
 * Evaluate a breakpoint condition against CPU state.
 * Format: "REGISTER OP VALUE" e.g. "A = 0xFF", "HL >= 0x4000". Equals is written = or ==.
 * A flag the state names by its letter may stand where a register does, as 1 or 0: "C = 1".
 * Returns { result, error? } — on parse error, result is false with an error message.
 *
 * @param cpuType the CPU component type ("m6502-cpu" …), as the Watch panel's evaluator
 *   takes it: some names are one processor's only.
 */
export function evaluateCondition(
  condition: string,
  cpuState: Record<string, unknown>,
  cpuType?: string,
): ConditionResult {
  const trimmed = condition.trim();
  if (!trimmed) return { result: true };

  const match = trimmed.match(
    /^([a-zA-Z][a-zA-Z0-9_']{0,4})\s*(!=|<=|>=|==|=|<|>)\s*(.+)$/
  );
  if (!match) return { result: false, error: `Invalid condition: ${trimmed}` };

  const [, regName, op, valueStr] = match;
  const register = getRegisterValue(regName, cpuState, cpuType);
  const flag = register === null ? getFlagValue(regName, cpuState) : null;
  if (register === null && flag === null) return { result: false, error: `Unknown register: ${regName}` };
  const regValue = register !== null ? register.value : Number(flag);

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

