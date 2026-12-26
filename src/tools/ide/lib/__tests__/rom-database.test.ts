/**
 * The connection to the database the user's ROMs are kept in.
 *
 * It is opened once and shared. `indexedDB.open` can throw where it stands,
 * when the browser refuses storage, and it was called inside the promise that
 * is kept as the connection: the promise rejected and stayed. Every ROM read
 * and write for the rest of the visit failed with that first refusal, however
 * the browser answered afterwards.
 */
import { closeRomDb, deleteRom, loadRom, saveRom } from "@/tools/ide/lib/persistence";

afterEach(async () => {
  jest.restoreAllMocks();
  await deleteRom("test-rom").catch(() => {});
  closeRomDb();
});

describe("the ROM database", () => {
  it("opens on the next call after an open that threw", async () => {
    jest.spyOn(indexedDB, "open").mockImplementationOnce(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });

    await expect(saveRom("test-rom", new Uint8Array([1]))).rejects.toThrow("The operation is insecure.");

    await saveRom("test-rom", new Uint8Array([1, 2]));
    expect([...(await loadRom("test-rom"))!]).toEqual([1, 2]);
  });

  it("opens on the next call after an open that failed", async () => {
    jest.spyOn(indexedDB, "open").mockImplementationOnce(() => {
      // A request that ends in an error, as a database that cannot be read does.
      const request = { error: new DOMException("Could not be read.", "UnknownError") } as IDBOpenDBRequest;
      queueMicrotask(() => request.onerror?.(new Event("error")));
      return request;
    });

    await expect(loadRom("test-rom")).rejects.toThrow("Could not be read.");

    expect(await loadRom("test-rom")).toBeNull();
  });

  it("is opened once for calls made together", async () => {
    const open = jest.spyOn(indexedDB, "open");

    await Promise.all([saveRom("test-rom", new Uint8Array([7])), loadRom("test-rom"), loadRom("test-rom")]);

    expect(open).toHaveBeenCalledTimes(1);
  });
});
