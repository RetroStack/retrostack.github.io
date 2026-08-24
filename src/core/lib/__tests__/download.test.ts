/**
 * The download helper's contract, which Firefox and Safari enforce and Chrome does not:
 * the anchor is in the document when it is clicked, and the object URL is revoked only
 * after the click has been dispatched.
 */
import { triggerDownload } from "@/core/lib/download";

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
