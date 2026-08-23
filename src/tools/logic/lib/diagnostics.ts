/**
 * Diagnostics helpers
 *
 * The runtime reports two kinds of problems through the same ValidationResult
 * shape: what validate() finds in the wiring, and what getRuntimeDiagnostics()
 * finds in the running circuit (faulted devices, an unsettled tick). The UI
 * shows them as one list, so it needs a pure way to combine results.
 */

import type { ValidationResult } from "@/tools/logic/lib/types";

/**
 * Combine validation results into one. Errors and warnings keep their order,
 * first result first; the merge is valid only when every input is.
 */
export function mergeValidationResults(...results: ValidationResult[]): ValidationResult {
  return {
    valid: results.every((result) => result.valid),
    errors: results.flatMap((result) => result.errors),
    warnings: results.flatMap((result) => result.warnings),
  };
}
