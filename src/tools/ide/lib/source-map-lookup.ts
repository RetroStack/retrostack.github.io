/**
 * Look up source line from a machine address using the assembler's source map.
 */
import type { SourceMapEntry } from "@/tools/ide/lib/types/assembler";

/**
 * Find the source line corresponding to a given address.
 * Returns the line number (1-based) or null if not found.
 */
export function addressToLine(
  address: number,
  sourceMap: SourceMapEntry[]
): number | null {
  for (const entry of sourceMap) {
    if (address >= entry.address && address < entry.address + entry.size) {
      return entry.line;
    }
  }
  return null;
}

/**
 * Find the address corresponding to a given source line.
 * Returns the address or null if not found.
 */
export function lineToAddress(
  line: number,
  sourceMap: SourceMapEntry[]
): number | null {
  for (const entry of sourceMap) {
    if (entry.line === line) {
      return entry.address;
    }
  }
  return null;
}
