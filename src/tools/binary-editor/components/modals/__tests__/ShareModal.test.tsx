import { render, screen } from "@testing-library/react";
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

  it("warns, but still shares, between the recommended and maximum lengths", () => {
    renderModal(noiseBytes(3 * 1024));

    expect(screen.getByText(/Some platforms may not support URLs this long/)).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });
});
