/** Prefixes of per-sheet item keys: wire, bus, bus entry, junction, no-connect, label, sheet pin. */
export type SchItemPrefix = "w" | "b" | "be" | "j" | "nc" | "l" | "sp";

/**
 * Key naming a connectable item within one sheet file, shared by painting,
 * hit-testing and connectivity. Items without a uuid use their list index.
 */
export function schItemKey(prefix: SchItemPrefix, uuid: string | undefined, index: number): string {
  return `${prefix}:${uuid ?? `#${index}`}`;
}

export function pinKey(symbolUuid: string, pinNumber: string): string {
  return `p:${symbolUuid}/${pinNumber}`;
}

/** The symbol and pin of a `pinKey`; uuids hold no "/", pin numbers may. */
export function parsePinKey(key: string): { symbol: string; pin: string } | undefined {
  const slash = key.indexOf("/");
  return key.startsWith("p:") && slash > 2 ? { symbol: key.slice(2, slash), pin: key.slice(slash + 1) } : undefined;
}
