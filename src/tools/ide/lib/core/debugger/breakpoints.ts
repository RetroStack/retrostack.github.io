export interface Breakpoint {
  id: string;
  /** Resolved address (set after assembly via sourceMap) */
  address: number;
  /** Source line number (1-based) — the stable identifier. Undefined for address-only breakpoints. */
  line?: number;
  enabled: boolean;
  condition?: string;
  hitCount?: number;
  /** Action when hit: "pause" (default) or "log" (log and continue) */
  action?: "pause" | "log";
  /** Expression to log when action is "log" */
  logExpression?: string;
}
