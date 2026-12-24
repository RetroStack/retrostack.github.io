/**
 * newId: an id where the platform's own UUID function is missing, as it is
 * outside a secure context.
 */
import { newId } from "../id";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Run with `crypto.randomUUID` taken away, as a page served over plain HTTP finds it. */
function withoutRandomUUID<T>(run: () => T): T {
  // Shadowed on the object itself; taking the shadow away puts back whatever was there.
  const own = Object.getOwnPropertyDescriptor(globalThis.crypto, "randomUUID");
  Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true, writable: true });
  try {
    return run();
  } finally {
    if (own) Object.defineProperty(globalThis.crypto, "randomUUID", own);
    else delete (globalThis.crypto as { randomUUID?: unknown }).randomUUID;
  }
}

describe("newId", () => {
  it("is a version 4 UUID", () => {
    expect(newId()).toMatch(V4);
  });

  it("uses the platform's own function where there is one", () => {
    const spy = jest.spyOn(globalThis.crypto, "randomUUID").mockReturnValue("11111111-2222-4333-8444-555555555555");

    expect(newId()).toBe("11111111-2222-4333-8444-555555555555");

    spy.mockRestore();
  });

  it("is still a version 4 UUID where the platform has no such function", () => {
    withoutRandomUUID(() => {
      expect(globalThis.crypto.randomUUID).toBeUndefined();

      const ids = Array.from({ length: 200 }, () => newId());

      for (const id of ids) expect(id).toMatch(V4);
      expect(new Set(ids).size).toBe(200);
    });
  });

  // Held until now by the tests of three wrappers around it, one per tool.
  it("does not repeat itself over a thousand ids, with the platform's function or without", () => {
    expect(new Set(Array.from({ length: 1000 }, () => newId())).size).toBe(1000);
    withoutRandomUUID(() => expect(new Set(Array.from({ length: 1000 }, () => newId())).size).toBe(1000));
  });

  it("is 36 characters, lower case, and goes into a URL as it is", () => {
    for (const id of [newId(), withoutRandomUUID(() => newId())]) {
      expect(id).toHaveLength(36);
      expect(id).toBe(id.toLowerCase());
      expect(encodeURIComponent(id)).toBe(id);
    }
  });

  it("sets the version and variant bits whatever the random bytes are", () => {
    withoutRandomUUID(() => {
      const fill = (value: number) =>
        jest.spyOn(globalThis.crypto, "getRandomValues").mockImplementation((array) => {
          (array as Uint8Array).fill(value);
          return array;
        });

      let spy = fill(0xff);
      expect(newId()).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
      spy.mockRestore();

      spy = fill(0x00);
      expect(newId()).toBe("00000000-0000-4000-8000-000000000000");
      spy.mockRestore();
    });
  });
});
