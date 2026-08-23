/**
 * The download helper's contract, which Firefox and Safari enforce and Chrome does not:
 * the anchor is in the document when it is clicked, and the object URL is revoked only
 * after the click has been dispatched.
 */
import "./setup";
import { triggerDownload } from "@/tools/ide/lib/persistence";

describe("triggerDownload", () => {
  const createObjectURL = jest.fn(() => "blob:test");
  const revokeObjectURL = jest.fn();
  let connectedAtClick: boolean | null = null;

  beforeEach(() => {
    jest.useFakeTimers();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    connectedAtClick = null;
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      connectedAtClick = this.isConnected;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it("clicks an anchor that is attached to the document, then removes it", () => {
    triggerDownload(new Blob(["hello"], { type: "text/plain" }), "hello.txt");
    expect(connectedAtClick).toBe(true);
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("sets the download name from the argument and the href from the object URL", () => {
    let seen: { href: string; download: string } | null = null;
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      seen = { href: this.href, download: this.download };
    });
    triggerDownload(new Blob(["x"]), "listing.lst");
    expect(seen).toEqual({ href: "blob:test", download: "listing.lst" });
  });

  it("revokes the object URL only after the click has been dispatched", () => {
    triggerDownload(new Blob(["x"]), "x.bin");
    expect(revokeObjectURL).not.toHaveBeenCalled();
    jest.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });
});

describe("tape converter downloadResult", () => {
  it("regenerates the bytes and hands them to triggerDownload under the conversion's filename", async () => {
    const { useTapeConverterStore } = await import("@/tools/ide/views/tape-converter/store");
    const { encodingAdapters } = await import("@/tools/ide/views/tape-converter/encoding-adapters");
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
