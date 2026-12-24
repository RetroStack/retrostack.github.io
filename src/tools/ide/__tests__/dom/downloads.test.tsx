/**
 * The tape converter's download path: the bytes are regenerated on demand and handed to
 * the shared download helper (core/lib/download) under the conversion's filename.
 */
import "@/tools/ide/testing/dom-setup";

describe("tape converter downloadResult", () => {
  it("regenerates the bytes and hands them to triggerDownload under the conversion's filename", async () => {
    const { useTapeConverterStore } = await import("@/tools/ide/store/tape-converter-store");
    const { encodingAdapters } = await import("@/tools/ide/lib/tape-converter/encoding-adapters");
    const adapter = encodingAdapters[0];
    useTapeConverterStore.setState({
      inputFileName: "demo.cas",
      parsedClockHz: adapter.referenceClockHz,
      _transitions: adapter.encode(new Uint8Array([1, 2, 3]), adapter.referenceClockHz),
    });
    const createObjectURL = jest.fn((_blob: Blob) => "blob:tape");
    Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() });
    let seen: string | null = null;
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      seen = this.download;
    });
    useTapeConverterStore.getState().downloadResult("direct-wav");
    expect(seen).toBe("demo.wav");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(createObjectURL.mock.calls[0][0].size).toBeGreaterThan(44);
  });
});
