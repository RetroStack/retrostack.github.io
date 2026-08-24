/**
 * The promisification contract every storage module now relies on: results
 * come back as-is, failures keep their DOMException (name included), and a
 * transaction settles on commit or abort - never on request success alone.
 */
import { promisifyRequest, promisifyTransaction } from "@/core/lib/storage/idb";

const STORE = "items";
let counter = 0;

async function openTestDb(): Promise<IDBDatabase> {
  const request = indexedDB.open(`idb-helper-test-${counter++}`, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  return promisifyRequest(request);
}

describe("promisifyRequest", () => {
  it("resolves with the request result", async () => {
    const db = await openTestDb();
    const write = db.transaction(STORE, "readwrite");
    write.objectStore(STORE).put({ n: 1 }, "a");
    await promisifyTransaction(write);

    const stored = await promisifyRequest(db.transaction(STORE, "readonly").objectStore(STORE).get("a"));
    expect(stored).toEqual({ n: 1 });
    db.close();
  });

  it("rejects with the request's DOMException, name intact", async () => {
    const db = await openTestDb();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(1, "dup");
    const second = tx.objectStore(STORE).add(2, "dup");

    await expect(promisifyRequest(second)).rejects.toMatchObject({ name: "ConstraintError" });
    db.close();
  });
});

describe("promisifyTransaction", () => {
  it("resolves once the transaction has committed", async () => {
    const db = await openTestDb();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put("v", "k");
    await expect(promisifyTransaction(tx)).resolves.toBeUndefined();

    const stored = await promisifyRequest(db.transaction(STORE, "readonly").objectStore(STORE).get("k"));
    expect(stored).toBe("v");
    db.close();
  });

  it("rejects on a manual abort with a message naming the operation", async () => {
    const db = await openTestDb();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put("v", "k");
    const settled = promisifyTransaction(tx, "Save");
    tx.abort();

    await expect(settled).rejects.toThrow("Save aborted before it was committed");
    db.close();
  });

  it("rejects with the failing request's error when a request aborts it", async () => {
    const db = await openTestDb();
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(1, "dup");
    tx.objectStore(STORE).add(2, "dup");

    await expect(promisifyTransaction(tx, "Save")).rejects.toMatchObject({ name: "ConstraintError" });
    db.close();
  });
});
