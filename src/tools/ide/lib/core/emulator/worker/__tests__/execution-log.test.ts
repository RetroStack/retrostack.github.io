/** @jest-environment node */
import { ExecutionLog } from "../execution-log";
import { EXECUTION_LOG_CAP, type ExecutionLogEntry } from "../protocol";

const entry = (address: number): ExecutionLogEntry => ({ address, cycle: address, bytes: [], mnemonic: "NOP", operands: "", changes: [], memWrites: [], memReads: [] });
const addresses = (entries: ExecutionLogEntry[]) => entries.map((item) => item.address);

describe("the execution log", () => {
  it("gives up what it holds oldest first, and is empty afterwards", () => {
    const log = new ExecutionLog();
    expect(log.size).toBe(0);
    expect(log.drain()).toEqual([]);

    for (const address of [10, 20, 30]) log.push(entry(address));

    expect(log.size).toBe(3);
    expect(addresses(log.drain())).toEqual([10, 20, 30]);
    expect(log.size).toBe(0);
    expect(log.drain()).toEqual([]);
  });

  it("keeps only the newest entries once it is full, still oldest first", () => {
    const log = new ExecutionLog();
    for (let address = 0; address < EXECUTION_LOG_CAP + 5; address++) log.push(entry(address));

    expect(log.size).toBe(EXECUTION_LOG_CAP);
    const drained = addresses(log.drain());
    expect(drained).toHaveLength(EXECUTION_LOG_CAP);
    expect(drained[0]).toBe(5);
    expect(drained.at(-1)).toBe(EXECUTION_LOG_CAP + 4);
  });

  it("goes on in order after it has been drained part of the way round", () => {
    const log = new ExecutionLog();
    for (let address = 0; address < EXECUTION_LOG_CAP - 2; address++) log.push(entry(address));
    log.drain();

    // These four straddle the end of the ring.
    for (const address of [1, 2, 3, 4]) log.push(entry(address));

    expect(addresses(log.drain())).toEqual([1, 2, 3, 4]);
  });

  it("forgets everything when it is cleared", () => {
    const log = new ExecutionLog();
    for (const address of [1, 2, 3]) log.push(entry(address));

    log.clear();

    expect(log.size).toBe(0);
    expect(log.drain()).toEqual([]);
    log.push(entry(9));
    expect(addresses(log.drain())).toEqual([9]);
  });
});
