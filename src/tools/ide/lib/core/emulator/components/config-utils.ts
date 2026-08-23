import { parseNum } from "@/tools/ide/lib/parse-num";

/**
 * Parse start address and size from a component config object.
 * Supports multiple config formats:
 *   - { start, size }
 *   - { startAddress, endAddress }
 *   - { startAddress, size }
 *   - { size } (start defaults to 0)
 *
 * @param config  Component configuration object
 * @param defaults  Optional defaults for start and size
 */
export function parseComponentRange(
  config: Record<string, unknown>,
  defaults?: { start?: number; size?: number }
): { start: number; size: number } {
  const defaultStart = defaults?.start ?? 0;
  const defaultSize = defaults?.size ?? 256;

  // A config with `start` and no `size` used to reach parseNum(undefined), where `v.trim()`
  // throws a TypeError — and the caller's declared default, the whole point of the second
  // argument, was skipped on this branch and the one below it.
  if (config.start !== undefined) {
    return {
      start: field(config.start, "start"),
      size: config.size !== undefined ? field(config.size, "size") : defaultSize,
    };
  }

  if (config.startAddress !== undefined) {
    const start = field(config.startAddress, "startAddress");
    if (config.endAddress !== undefined) {
      return { start, size: field(config.endAddress, "endAddress") - start + 1 };
    }
    return { start, size: config.size !== undefined ? field(config.size, "size") : defaultSize };
  }

  return {
    start: defaultStart,
    size: config.size !== undefined ? field(config.size, "size") : defaultSize,
  };
}

/**
 * Parse one config field. A missing field is the caller's business — a present but
 * unparseable one is not, and must not become NaN: SystemBus builds its lookup tables with
 * `for (addr = start; addr < start + size; addr++)`, which runs zero times against NaN, so
 * the component silently vanishes from the address map instead of failing.
 */
function field(value: unknown, name: string): number {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new TypeError(`component config "${name}" must be a number or a string, got ${typeof value}`);
  }
  const parsed = parseNum(value);
  if (!Number.isFinite(parsed)) {
    throw new TypeError(`component config "${name}" is not a valid number: ${JSON.stringify(value)}`);
  }
  return parsed;
}
