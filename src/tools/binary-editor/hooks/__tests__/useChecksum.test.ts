/**
 * Checksum state.
 *
 * `lib/analysis/checksum.ts` computes the digests and is covered there. What
 * this adds is the state around them: the abort flag that stops a late result
 * repopulating a cleared panel, the region-bounds validation the hook owns
 * rather than the library, and the auto-calculate effect.
 *
 * `jest.setup.ts` installs Node's `webcrypto` over jsdom's crypto, so the SHA
 * algorithms run for real rather than through a stub.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { useChecksum } from "../useChecksum";

const DATA = new Uint8Array([0x41, 0x42, 0x43, 0x44]);

function mount(data: Uint8Array = DATA, options: { autoCalculate?: boolean } = {}) {
  return renderHook((props: { data: Uint8Array }) => useChecksum({ data: props.data, ...options }), {
    initialProps: { data },
  });
}

describe("calculating", () => {
  it("starts with nothing", () => {
    const { result } = mount();
    expect(result.current.checksums).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.isCalculating).toBe(false);
  });

  it("fills in every algorithm", async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.calculateAll();
    });

    await waitFor(() => expect(result.current.checksums).not.toBeNull());
    expect(result.current.checksums).toMatchObject({
      crc32: expect.any(String),
      md5: expect.any(String),
      sha1: expect.any(String),
      sha256: expect.any(String),
    });
  });

  it("exposes the common ones directly", async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.calculateAll();
    });

    await waitFor(() => expect(result.current.crc32).not.toBeNull());
    expect(result.current.crc32).toBe(result.current.checksums?.crc32);
    expect(result.current.sha256).toBe(result.current.checksums?.sha256);
  });

  it("records how long it took", async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.calculateAll();
    });

    await waitFor(() => expect(result.current.checksums).not.toBeNull());
    expect(result.current.calculationTime).toBeGreaterThanOrEqual(0);
  });

  it("computes a single algorithm", async () => {
    const { result } = mount();
    let value: string | null = null;
    await act(async () => {
      value = await result.current.calculate("crc32");
    });

    expect(typeof value).toBe("string");
  });

  it("agrees with itself across two runs of the same data", async () => {
    const first = mount();
    await act(async () => {
      await first.result.current.calculateAll();
    });
    const second = mount();
    await act(async () => {
      await second.result.current.calculateAll();
    });

    await waitFor(() => expect(second.result.current.checksums).not.toBeNull());
    expect(first.result.current.checksums?.sha256).toBe(second.result.current.checksums?.sha256);
  });
});

describe("empty data", () => {
  it("declines to calculate a region", async () => {
    const { result } = mount(new Uint8Array(0));
    let value: string | null = "x";
    await act(async () => {
      value = await result.current.calculateRegion(0, 0, "crc32");
    });
    expect(value).toBeNull();
  });

  it("fails verification rather than throwing", async () => {
    const { result } = mount(new Uint8Array(0));
    let ok = true;
    await act(async () => {
      ok = await result.current.verify("anything", "crc32");
    });
    expect(ok).toBe(false);
  });
});

describe("region bounds", () => {
  it("computes over an inclusive range", async () => {
    // `end` is inclusive: 0..3 on a four-byte buffer is the whole thing.
    const { result } = mount();
    let whole: string | null = null;
    let region: string | null = null;
    await act(async () => {
      whole = await result.current.calculate("crc32");
      region = await result.current.calculateRegion(0, 3, "crc32");
    });

    expect(region).toBe(whole);
  });

  it.each([
    ["a negative start", -1, 2],
    ["an end past the last byte", 0, 4],
    ["a start after the end", 3, 1],
  ])("rejects %s", async (_label, start, end) => {
    // This validation lives in the hook, not in `lib/analysis/checksum.ts`.
    const { result } = mount();
    let value: string | null = "x";
    await act(async () => {
      value = await result.current.calculateRegion(start, end, "crc32");
    });

    expect(value).toBeNull();
    await waitFor(() => expect(result.current.error).toBe("Invalid region bounds"));
  });

  it("accepts the last byte as the end", async () => {
    // The boundary the rejection above sits one past.
    const { result } = mount();
    let value: string | null = null;
    await act(async () => {
      value = await result.current.calculateRegion(3, 3, "crc32");
    });
    expect(typeof value).toBe("string");
  });
});

describe("verifying", () => {
  it("accepts the value it just computed", async () => {
    const { result } = mount();
    let computed: string | null = null;
    await act(async () => {
      computed = await result.current.calculate("crc32");
    });

    let ok = false;
    await act(async () => {
      ok = await result.current.verify(computed as unknown as string, "crc32");
    });
    expect(ok).toBe(true);
  });

  it("rejects a wrong one without throwing", async () => {
    const { result } = mount();
    let ok = true;
    await act(async () => {
      ok = await result.current.verify("deadbeef", "crc32");
    });
    expect(ok).toBe(false);
  });
});

describe("clearing", () => {
  it("empties the results and the error", async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.calculateAll();
    });
    await waitFor(() => expect(result.current.checksums).not.toBeNull());

    act(() => result.current.clear());

    expect(result.current.checksums).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.calculationTime).toBe(0);
    expect(result.current.isCalculating).toBe(false);
  });

  it("stops an in-flight calculation from repopulating the panel", async () => {
    // The abort flag exists for exactly this: a user who clears while a large
    // file is hashing must not see the results appear a moment later.
    const { result } = mount(new Uint8Array(4096).fill(0x5a));

    let pending: Promise<unknown>;
    act(() => {
      pending = result.current.calculateAll();
    });
    act(() => result.current.clear());
    await act(async () => {
      await pending;
    });

    expect(result.current.checksums).toBeNull();
  });
});

describe("auto-calculate", () => {
  it("runs on mount when enabled", async () => {
    const { result } = mount(DATA, { autoCalculate: true });
    await waitFor(() => expect(result.current.checksums).not.toBeNull());
  });

  it("stays idle when disabled", async () => {
    const { result } = mount(DATA);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.checksums).toBeNull();
  });

  it("recalculates when the data changes", async () => {
    const { result, rerender } = mount(DATA, { autoCalculate: true });
    await waitFor(() => expect(result.current.checksums).not.toBeNull());
    const first = result.current.checksums?.crc32;

    rerender({ data: new Uint8Array([0x00, 0x01]) });

    await waitFor(() => expect(result.current.checksums?.crc32).not.toBe(first));
  });

  it("clears rather than hashing nothing when the data empties", async () => {
    const { result, rerender } = mount(DATA, { autoCalculate: true });
    await waitFor(() => expect(result.current.checksums).not.toBeNull());

    rerender({ data: new Uint8Array(0) });

    await waitFor(() => expect(result.current.checksums).toBeNull());
  });
});
