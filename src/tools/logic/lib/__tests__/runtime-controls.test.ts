/**
 * Which queue items a step added.
 *
 * The panel marks them as new. They were told apart by a key made of the
 * device, the ticks left and the output pins, which is not what an item is:
 * a clock's fresh item has the key of the one the step just took, so it was
 * never marked, and an item that only counted down a tick had a key nothing
 * had before, so it was.
 */
import { LogicRuntime } from "@/tools/logic/lib/LogicRuntime";
import { getQueueItemKey, stepLevels } from "../runtime-controls";
import type { UseLogicRuntimeReturn } from "@/tools/logic/hooks/useLogicRuntime";
import type { QueueItem } from "@/tools/logic/lib/LogicRuntime";

/** The two things a step needs of the runtime's hook. */
const stepping = (step: () => void, items: () => QueueItem[]) =>
  ({ step, getQueueDebugInfo: () => ({ items: items(), currentTickItems: [], pendingItems: [] }) }) as unknown as UseLogicRuntimeReturn;

describe("stepLevels", () => {
  it("marks a clock's next item as new, though it has the key of the one the step took", () => {
    const runtime = new LogicRuntime();
    runtime.addDevice("FREE_CLOCK", {});
    const hook = stepping(
      () => runtime.loop({ maxPasses: 1 }),
      () => runtime.getQueueDebugInfo().items,
    );
    const before = runtime.getQueueDebugInfo().items;
    expect(before).toHaveLength(1);

    const added = stepLevels(hook, 1, () => undefined);

    const after = runtime.getQueueDebugInfo().items;
    expect(after).toHaveLength(1);
    // The same key, and another item.
    expect(getQueueItemKey(after[0]!)).toBe(getQueueItemKey(before[0]!));
    expect(after[0]).not.toBe(before[0]);
    expect([...added]).toEqual([after[0]]);
  });

  it("does not mark an item that only counted down: the runtime counts it down in place", () => {
    // As `finishTick` does: the waiting item is the same object, a tick nearer.
    const waiting: QueueItem = { deviceId: "D1", ticks: 3, output: { Q: true } } as QueueItem;
    const queue = [waiting];
    const hook = stepping(
      () => {
        waiting.ticks -= 1;
      },
      () => [...queue],
    );

    expect(stepLevels(hook, 1, () => undefined).size).toBe(0);
    expect(waiting.ticks).toBe(2);
  });

  it("marks what the steps added and nothing that was there, and records the sniffers after each step", () => {
    const kept: QueueItem = { deviceId: "D1", ticks: 0, output: { Q: true } } as QueueItem;
    const queue = [kept];
    const record = jest.fn();
    const hook = stepping(
      () => queue.push({ deviceId: "D1", ticks: 0, output: { Q: true } } as QueueItem),
      () => [...queue],
    );

    const added = stepLevels(hook, 3, record);

    expect(record).toHaveBeenCalledTimes(3);
    expect([...added]).toEqual(queue.slice(1));
    expect(added.has(kept)).toBe(false);
  });
});
