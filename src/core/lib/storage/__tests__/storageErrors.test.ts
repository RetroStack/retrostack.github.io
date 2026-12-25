/**
 * Saying why a storage write failed.
 *
 * Four places in the app each decided for themselves what a full disk looks
 * like, and disagreed: one matched only a DOMException by name, one only the
 * modern name, one called every failure "quota exceeded". This is the one
 * answer they now share.
 */
import { STORAGE_OK, classifyStorageError, storageFailure } from "../storageErrors";

describe("classifyStorageError", () => {
  it.each([
    ["Chrome, Edge and Safari", new DOMException("full", "QuotaExceededError")],
    ["Firefox's older name", new DOMException("full", "NS_ERROR_DOM_QUOTA_REACHED")],
    ["the legacy code alone", { code: 22 }],
    ["Firefox's legacy code alone", { code: 1014 }],
    ["an error that is not a DOMException", Object.assign(new Error("full"), { name: "QuotaExceededError" })],
  ])("calls it a full store for %s", (_label, error) => {
    expect(classifyStorageError(error)).toBe("quota");
  });

  it.each([
    ["storage the browser will not let the site use", new DOMException("denied", "SecurityError")],
    ["a store that is gone", new DOMException("closing", "InvalidStateError")],
  ])("calls it unavailable for %s", (_label, error) => {
    expect(classifyStorageError(error)).toBe("unavailable");
  });

  it.each([
    ["another error", new Error("QuotaExceededError")],
    ["a string", "QuotaExceededError"],
    ["nothing", null],
    ["undefined", undefined],
  ])("does not guess from %s", (_label, error) => {
    expect(classifyStorageError(error)).toBe("unknown");
  });
});

describe("storageFailure", () => {
  it("says the store is full, whatever the browser's own wording", () => {
    expect(storageFailure(new DOMException("The quota has been exceeded.", "QuotaExceededError"))).toMatchObject({
      ok: false,
      kind: "quota",
      message: "Browser storage is full.",
    });
  });

  it("says the store cannot be used, with the two usual causes", () => {
    expect(storageFailure(new DOMException("The operation is insecure.", "SecurityError"))).toMatchObject({
      ok: false,
      kind: "unavailable",
      message: "Browser storage is unavailable (private mode, or site data is blocked).",
    });
  });

  it("passes on what it does not recognise", () => {
    expect(storageFailure(new Error("disk on fire"))).toMatchObject({ ok: false, kind: "unknown", message: "disk on fire" });
    expect(storageFailure("odd")).toMatchObject({ kind: "unknown", message: "odd" });
  });

  it("keeps what was caught, for whoever logs the failure", () => {
    // The message is for the person at the page. The exception, with its name and stack, was dropped.
    const caught = new DOMException("The quota has been exceeded.", "QuotaExceededError");

    expect(storageFailure(caught)).toHaveProperty("cause", caught);
  });

  it("has one value for success", () => {
    expect(STORAGE_OK).toEqual({ ok: true });
  });
});
