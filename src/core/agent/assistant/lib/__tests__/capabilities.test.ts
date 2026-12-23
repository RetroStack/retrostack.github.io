import { checkStorage, hasWebGpu, probeGpu, storageHeadroom, STORAGE_MARGIN, type GpuLike } from "@/core/agent/assistant/lib/capabilities";

const adapter = (features: string[], maxBufferSize = 2 ** 30) => ({ features: new Set(features), limits: { maxBufferSize } });
const gpu = (result: ReturnType<GpuLike["requestAdapter"]>): GpuLike => ({ requestAdapter: () => result });

describe("probeGpu", () => {
  it("reports 16-bit shaders and the largest buffer", async () => {
    await expect(probeGpu(gpu(Promise.resolve(adapter(["shader-f16"], 4096))))).resolves.toEqual({ shaderF16: true, maxBufferBytes: 4096 });
    await expect(probeGpu(gpu(Promise.resolve(adapter([]))))).resolves.toMatchObject({ shaderF16: false });
  });

  it("asks for the fast GPU on a machine with two", async () => {
    const requestAdapter = jest.fn().mockResolvedValue(adapter([]));
    await probeGpu({ requestAdapter });
    expect(requestAdapter).toHaveBeenCalledWith({ powerPreference: "high-performance" });
  });

  it("finds nothing without WebGPU, without an adapter, or when asking fails", async () => {
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    await expect(probeGpu(undefined)).resolves.toBeNull();
    await expect(probeGpu(gpu(Promise.resolve(null)))).resolves.toBeNull();
    await expect(probeGpu(gpu(Promise.reject(new Error("GPU process crashed"))))).resolves.toBeNull();
    warned.mockRestore();
  });

  // The reason was swallowed: a crashed GPU process looked the same as a browser with no GPU.
  it("says in the console why asking for an adapter failed", async () => {
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});
    const crash = new Error("GPU process crashed");

    await probeGpu(gpu(Promise.reject(crash)));

    expect(warned).toHaveBeenCalledWith(expect.stringContaining("adapter"), crash);
    warned.mockRestore();
  });

  it("stays quiet where there is simply no WebGPU or no adapter", async () => {
    const warned = jest.spyOn(console, "warn").mockImplementation(() => {});

    await probeGpu(undefined);
    await probeGpu(gpu(Promise.resolve(null)));

    expect(warned).not.toHaveBeenCalled();
    warned.mockRestore();
  });
});

describe("hasWebGpu", () => {
  it("tells a browser with WebGPU from one without, whatever GPU it has", () => {
    expect(hasWebGpu(gpu(Promise.resolve(null)))).toBe(true);
    expect(hasWebGpu(undefined)).toBe(false);
  });
});

describe("storageHeadroom", () => {
  it("is the quota less what the site already stores", async () => {
    await expect(storageHeadroom({ estimate: async () => ({ quota: 10_000, usage: 2_500 }) })).resolves.toBe(7_500);
  });

  it("is unknown where the browser gives no estimate or no quota", async () => {
    await expect(storageHeadroom(undefined)).resolves.toBeNull();
    await expect(storageHeadroom({ estimate: async () => ({ usage: 1 }) })).resolves.toBeNull();
    await expect(storageHeadroom({ estimate: () => Promise.reject(new Error("blocked")) })).resolves.toBeNull();
  });
});

describe("checkStorage", () => {
  const variant = { downloadBytes: 1_000_000 };

  it("fits when the room covers the download and the cache's bookkeeping", () => {
    expect(checkStorage(variant, 1_000_000 * STORAGE_MARGIN)).toEqual({ ok: true });
  });

  it("says how much is needed and how much is free when it does not fit", () => {
    expect(checkStorage(variant, 1_000_000)).toEqual({ ok: false, needBytes: 1_100_000, freeBytes: 1_000_000 });
  });

  it("lets the download try where the browser does not say", () => {
    expect(checkStorage(variant, null)).toEqual({ ok: true });
  });
});
