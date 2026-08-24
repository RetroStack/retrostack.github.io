/**
 * IndexedDB request and transaction promisification
 *
 * IDBRequest and IDBTransaction are event-based; every storage module used to
 * wrap them in its own `new Promise` with its own error convention - some
 * rejected with the DOMException, some with a fresh `Error` that lost it.
 * These two helpers are the single place that translation happens:
 * rejections carry the underlying error (the corruption detector keys on its
 * name), and a transaction promise settles on commit rather than on request
 * success, because an accepted request can still be rolled back when the
 * transaction aborts.
 *
 * @module core/lib/storage/idb
 */

/** Resolve with the request's result, or reject with its error. */
export function promisifyRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

/**
 * Resolve when the transaction commits; reject when it aborts.
 *
 * A failing request's "error" event bubbles to the transaction first, while
 * `transaction.error` is still null; the abort that follows is where the
 * request's DOMException is available, so that is where the rejection is
 * raised. A manual `abort()` carries no error, and rejects with a message
 * naming the operation (`what`): "Save aborted before it was committed".
 */
export function promisifyTransaction(transaction: IDBTransaction, what = "Transaction"): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error(`${what} aborted before it was committed`));
  });
}
