import { EXECUTION_LOG_CAP, type ExecutionLogEntry } from "./protocol";

/**
 * The instructions run most recently, for the debugger's log: a ring that
 * holds the newest `EXECUTION_LOG_CAP` and gives them up oldest first.
 */
export class ExecutionLog {
  /** Allocated on the first entry: a machine that is never logged pays nothing. */
  private buffer: (ExecutionLogEntry | null)[] = [];
  /** Where the next entry goes. */
  private head = 0;
  private count = 0;

  /** How many entries are waiting to be drained. */
  get size(): number {
    return this.count;
  }

  push(entry: ExecutionLogEntry): void {
    if (this.buffer.length === 0) {
      this.buffer = new Array(EXECUTION_LOG_CAP).fill(null);
    }
    this.buffer[this.head] = entry;
    this.head = (this.head + 1) % EXECUTION_LOG_CAP;
    if (this.count < EXECUTION_LOG_CAP) this.count++;
  }

  /** Every entry held, oldest first. The log is empty afterwards. */
  drain(): ExecutionLogEntry[] {
    if (this.count === 0) return [];
    const start = (this.head - this.count + EXECUTION_LOG_CAP) % EXECUTION_LOG_CAP;
    const result: ExecutionLogEntry[] = new Array(this.count);
    for (let i = 0; i < this.count; i++) {
      result[i] = this.buffer[(start + i) % EXECUTION_LOG_CAP]!;
    }
    this.count = 0;
    return result;
  }

  clear(): void {
    this.count = 0;
    this.head = 0;
  }
}
