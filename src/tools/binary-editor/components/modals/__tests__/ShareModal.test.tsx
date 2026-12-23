import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ShareModal } from "../ShareModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({
  useFocusTrap: () => ({ current: null }),
}));

const mockShowToast = jest.fn();
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

/** Deterministic noise: incompressible, so the URL length tracks the data size. */
function noiseBytes(length: number): Uint8Array {
  const out = new Uint8Array(length);
  let state = 12345;
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out[i] = state >>> 24;
  }
  return out;
}

function renderModal(data: Uint8Array) {
  return render(<ShareModal isOpen onClose={jest.fn()} name="27C512" data={data} />);
}

describe("ShareModal", () => {
  it("shares a 64 KB erased EPROM image that a size estimate would have refused", () => {
    renderModal(new Uint8Array(64 * 1024).fill(0xff));

    const url = screen.getByRole("textbox") as HTMLInputElement;
    expect(url.value).toMatch(/\/tools\/binary-rom-editor\/shared#1:/);
    expect(screen.getByText("Ready to share")).toBeInTheDocument();
    expect(screen.queryByText(/too large/i)).not.toBeInTheDocument();
  });

  it("does not offer a URL that exceeds the maximum length", () => {
    renderModal(noiseBytes(8 * 1024));

    expect(screen.getByText(/exceeds the maximum length/i)).toBeInTheDocument();
    expect(screen.getByText("File too large to share")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  describe("copying the link", () => {
    const refusing = { writeText: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) };
    function browser(clipboard: unknown, execCommand: (() => boolean) | undefined) {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
      Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
    }
    beforeEach(() => mockShowToast.mockClear());
    afterEach(() => browser(undefined, undefined));

    it("says the link was copied when it was", async () => {
      const written: string[] = [];
      browser({ writeText: async (text: string) => void written.push(text) }, undefined);
      renderModal(new Uint8Array(16).fill(0xff));

      fireEvent.click(screen.getByTitle("Copy to clipboard"));

      await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("URL copied to clipboard", "success"));
      expect(written[0]).toMatch(/\/tools\/binary-rom-editor\/shared#1:/);
    });

    it("does not say copied when the clipboard refuses and the older way copies nothing", async () => {
      // The fallback ran execCommand and reported success whatever it answered.
      browser(refusing, () => false);
      renderModal(new Uint8Array(16).fill(0xff));

      fireEvent.click(screen.getByTitle("Copy to clipboard"));

      await waitFor(() => expect(mockShowToast).toHaveBeenCalled());
      expect(mockShowToast).not.toHaveBeenCalledWith("URL copied to clipboard", "success");
      expect(mockShowToast).toHaveBeenCalledWith(
        "The browser refused access to the clipboard. Select the URL and copy it instead.",
        "error",
      );
    });

    it("says copied when the older way did copy", async () => {
      browser(refusing, () => true);
      renderModal(new Uint8Array(16).fill(0xff));

      fireEvent.click(screen.getByTitle("Copy to clipboard"));

      await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith("URL copied to clipboard", "success"));
    });
  });

  it("warns, but still shares, between the recommended and maximum lengths", () => {
    renderModal(noiseBytes(3 * 1024));

    expect(screen.getByText(/Some platforms may not support URLs this long/)).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});
