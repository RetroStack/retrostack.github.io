/**
 * One run at a time
 *
 * For work that must not run beside itself: a one-time copy of stored data,
 * where two runs side by side would each copy the same records. Runs in this
 * page queue behind one another, and across tabs where the browser has Web
 * Locks. Without them, a second tab runs beside the first, and the work has to
 * be safe to repeat.
 *
 * @module core/lib/storage/exclusive
 */

export type ExclusiveRunner = <T>(run: () => Promise<T>) => Promise<T>;

/** A runner for one kind of work. `lockName` is what other tabs know it by. */
export function createExclusiveRunner(lockName: string): ExclusiveRunner {
  let inPage: Promise<unknown> = Promise.resolve();

  return <T>(run: () => Promise<T>): Promise<T> => {
    const acrossTabs = (): Promise<T> =>
      typeof navigator !== "undefined" && navigator.locks ? (navigator.locks.request(lockName, run) as Promise<T>) : run();
    const result = inPage.then(acrossTabs);
    inPage = result.catch(() => {});
    return result;
  };
}
