/**
 * Where a source line is in the program that was built last.
 */
import type { SourceMapEntry } from "@/tools/ide/lib/types/assembler";
import { useEditorStore } from "@/tools/ide/store/editor-store";

/** The first address each source line assembled to. */
export function lineAddresses(sourceMap: readonly SourceMapEntry[]): Map<number, number> {
  const addresses = new Map<number, number>();
  for (const entry of sourceMap) {
    if (!addresses.has(entry.line)) addresses.set(entry.line, entry.address);
  }
  return addresses;
}

/**
 * The address of a line in the program built last, for a breakpoint set on
 * it now: -1 for a line that made no code, and before anything is built. A
 * build gives every line breakpoint its address again.
 */
export function builtAddressOfLine(line: number): number {
  return lineAddresses(useEditorStore.getState().assemblyResult?.sourceMap ?? []).get(line) ?? -1;
}
