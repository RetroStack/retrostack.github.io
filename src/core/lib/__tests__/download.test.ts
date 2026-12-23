/**
 * The download helper's contract, which Firefox and Safari enforce and Chrome does not:
 * the anchor is in the document when it is clicked, and the object URL is revoked only
 * after the click has been dispatched.
 */
import { triggerDownload } from "@/core/lib/download";
import { bytesToBlob, downloadBytes, downloadText } from "@/core/lib/downloadFile";

/** A Blob's bytes, by the reader every environment has. */
function bytesOf(blob: Blob): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(Array.from(new Uint8Array(reader.result as ArrayBuffer)));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe("bytesToBlob", () => {
  it("holds the bytes of a view, not the whole buffer the view looks into", async () => {
    // `new Blob([view.buffer])` takes the buffer from end to end: a 4-byte
    // selection of a 64 KB ROM was written out as 64 KB. It shipped once.
    const whole = Uint8Array.from({ length: 64 }, (_, i) => i);
    const view = whole.subarray(10, 14);

    const blob = bytesToBlob(view);

    expect(blob.size).toBe(4);
    expect(await bytesOf(blob)).toEqual([10, 11, 12, 13]);
    expect(blob.type).toBe("application/octet-stream");
  });

  it("is not changed by what happens to the bytes afterwards", async () => {
    const bytes = Uint8Array.from([1, 2, 3]);
    const blob = bytesToBlob(bytes, "application/x-rom");

    bytes.fill(0);

    expect(await bytesOf(blob)).toEqual([1, 2, 3]);
    expect(blob.type).toBe("application/x-rom");
  });
});

describe("downloadBytes and downloadText", () => {
  const handed: Blob[] = [];
  let name = "";

  beforeEach(() => {
    handed.length = 0;
    Object.assign(URL, { createObjectURL: jest.fn((blob: Blob) => (handed.push(blob), "blob:test")), revokeObjectURL: jest.fn() });
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it("hands the bytes over under the given name", async () => {
    downloadBytes(Uint8Array.from([0xc3, 0x00, 0x80]), "boot.bin");

    expect(name).toBe("boot.bin");
    expect(await bytesOf(handed[0])).toEqual([0xc3, 0x00, 0x80]);
    expect(handed[0].type).toBe("application/octet-stream");
  });

  it("hands text over as plain text unless told its type", async () => {
    downloadText("0000  00        NOP", "listing.lst");
    downloadText('{"a":1}', "song.json", "application/json");

    expect(name).toBe("song.json");
    expect(handed.map((blob) => blob.type)).toEqual(["text/plain", "application/json"]);
    expect(String.fromCharCode(...(await bytesOf(handed[0])))).toBe("0000  00        NOP");
  });
});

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
