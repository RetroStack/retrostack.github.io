import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ShareModal } from "../ShareModal";
import { createMockCharacters, createMockConfig, noiseCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { MAX_URL_LENGTH, URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";

jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

const mockToastError = jest.fn();
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ showToast: jest.fn(), success: jest.fn(), error: mockToastError, info: jest.fn(), warning: jest.fn() }),
}));
const mockDownload = jest.fn();
jest.mock("@/core/lib/download", () => ({ triggerDownload: (...args: unknown[]) => mockDownload(...args) }));

function renderModal(characters: Character[], config: CharacterSetConfig, name = "Set") {
  return render(
    <ShareModal isOpen onClose={jest.fn()} name={name} description="" characters={characters} config={config} />,
  );
}

describe("ShareModal", () => {
  const config = createMockConfig({ width: 16, height: 16 });

  it("shares a sparse set that a size estimate would have refused", () => {
    renderModal(createMockCharacters(1024, 16, 16), config);

    const url = screen.getByRole("textbox") as HTMLInputElement;
    expect(url.value).toMatch(/\/tools\/character-rom-editor\/shared#2:/);
    expect(url.value.length).toBeLessThanOrEqual(MAX_URL_LENGTH);
    expect(screen.queryByText(/too large|exceeds/i)).not.toBeInTheDocument();
  });

  it("does not offer a URL that exceeds the maximum length", () => {
    renderModal(noiseCharacters(1024, 16, 16), config);

    expect(screen.getAllByText(URL_LENGTH_MESSAGES.error)).toHaveLength(1);
    // A link is too long for what it carries: fewer characters is one way out, a file the other.
    expect(screen.getByText("Export the set to a file, or share fewer characters.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /copy/i })).not.toBeInTheDocument();
  });

  // "Reduce the number of characters" was the advice for every failure: for this one, no number of characters helps.
  it("does not advise fewer characters for characters too large to share", () => {
    renderModal(createMockCharacters(2, 8, 8), createMockConfig({ width: 300, height: 8 }));

    expect(screen.getByText(/Character dimensions must be between 1x1 and 255x255 pixels \(got 300x8\)/)).toBeInTheDocument();
    expect(screen.getByText("Export the set to a file instead.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/fewer characters|reduce the number/i);
  });

  it("warns, but still shares, between the recommended and maximum lengths", () => {
    renderModal(noiseCharacters(96, 16, 16), config);

    expect(screen.getAllByText(URL_LENGTH_MESSAGES.warning)).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/Long URL Warning|may not work on all platforms/);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});

describe("ShareModal: copying the link", () => {
  const refusing = { writeText: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) };
  function browser(clipboard: unknown, execCommand: (() => boolean) | undefined) {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
    Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
  }
  afterEach(() => browser(undefined, undefined));
  const config = createMockConfig({ width: 8, height: 8 });

  it("says copied once the link is on the clipboard", async () => {
    const written: string[] = [];
    browser({ writeText: async (text: string) => void written.push(text) }, undefined);
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
    expect(written[0]).toMatch(/\/tools\/character-rom-editor\/shared#2:/);
  });

  it("says the copy failed when the clipboard refuses and the older way copies nothing", async () => {
    // The fallback ran execCommand and showed "Copied!" whatever it answered.
    browser(refusing, () => false);
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    const button = await screen.findByRole("button", { name: "Copy Failed" });
    expect(button).toHaveAttribute("title", "The browser refused access to the clipboard.");
    expect(screen.queryByRole("button", { name: "Copied!" })).toBeNull();
  });
});

/*
 * Download QR draws the code's SVG through an image onto a canvas. It
 * listened only for the image loading: when it did not, the object URL made
 * for it was never let go, and the button did nothing and said nothing.
 */
describe("ShareModal: downloading the QR code", () => {
  const RealImage = globalThis.Image;
  const createObjectURL = jest.fn(() => "blob:qr");
  const revokeObjectURL = jest.fn();

  function images(outcome: "load" | "error") {
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => (outcome === "load" ? this.onload?.() : this.onerror?.()));
      }
    }
    Object.defineProperty(globalThis, "Image", { configurable: true, writable: true, value: FakeImage });
  }

  beforeEach(() => {
    mockToastError.mockClear();
    mockDownload.mockClear();
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: createObjectURL });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: revokeObjectURL });
    HTMLCanvasElement.prototype.getContext = (() => ({ fillRect() {}, scale() {}, drawImage() {} })) as never;
    HTMLCanvasElement.prototype.toBlob = function (done: BlobCallback) {
      done(new Blob(["png"], { type: "image/png" }));
    };
  });
  afterEach(() => {
    Object.defineProperty(globalThis, "Image", { configurable: true, writable: true, value: RealImage });
  });

  const config = createMockConfig({ width: 8, height: 8 });

  it("says so, and lets go of the URL it made, when the image does not load", async () => {
    images("error");
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Download QR" }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not create the QR code image."));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:qr");
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it("says so when the browser gives no file for the canvas", async () => {
    images("load");
    HTMLCanvasElement.prototype.toBlob = function (done: BlobCallback) {
      done(null);
    };
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Download QR" }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not create the QR code image."));
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:qr");
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it("downloads a PNG named after the set, and says nothing, when all goes well", async () => {
    images("load");
    renderModal(createMockCharacters(4, 8, 8), config);

    fireEvent.click(screen.getByRole("button", { name: "Download QR" }));

    await waitFor(() => expect(mockDownload).toHaveBeenCalledTimes(1));
    const [blob, filename] = mockDownload.mock.calls[0] as [Blob, string];
    expect(blob.type).toBe("image/png");
    // The set's name as it is written, not lower-cased.
    expect(filename).toBe("Set-qr.png");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:qr");
    expect(mockToastError).not.toHaveBeenCalled();
  });

  /*
   * Every character that was not a letter or a digit became a dash of its
   * own: "8x8 (TRS-80)" was saved as "8x8--trs-80--qr.png", and a name in
   * another script as "---qr.png".
   */
  it.each([
    ["8x8 (TRS-80)", "8x8-TRS-80-qr.png"],
    ["日本", "character-set-qr.png"],
    ["  Font!  ", "Font-qr.png"],
  ])("names the PNG for a set called %j as %s", async (name, expected) => {
    images("load");
    renderModal(createMockCharacters(4, 8, 8), config, name);

    fireEvent.click(screen.getByRole("button", { name: "Download QR" }));

    await waitFor(() => expect(mockDownload).toHaveBeenCalledTimes(1));
    expect(mockDownload.mock.calls[0][1]).toBe(expected);
  });
});
