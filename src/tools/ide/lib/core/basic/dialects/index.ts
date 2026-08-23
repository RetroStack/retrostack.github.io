/**
 * BASIC dialect registry — maps dialect IDs to their definitions.
 */

import type { BasicDialect } from "@/tools/ide/lib/types/basic";
import { trs80Level2Dialect } from "./trs80-level2";
import { trs80Level1Dialect } from "./trs80-level1";
import { c64V2Dialect } from "./c64-v2";

const dialects = new Map<string, BasicDialect>();

export function registerDialect(dialect: BasicDialect): void {
  dialects.set(dialect.id, dialect);
}

export function getDialect(id: string): BasicDialect | undefined {
  return dialects.get(id);
}

export function getAllDialects(): BasicDialect[] {
  return [...dialects.values()];
}

// Auto-register built-in dialects
registerDialect(trs80Level2Dialect);
registerDialect(trs80Level1Dialect);
registerDialect(c64V2Dialect);
