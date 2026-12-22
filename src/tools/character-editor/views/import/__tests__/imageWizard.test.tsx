/**
 * The image import wizard's first step, and the two files it will not accept.
 *
 * Only the part that runs before an image is decoded is covered here. Past that
 * point the wizard calls `URL.createObjectURL` and draws the file through a
 * canvas to read its pixels back with `getImageData` - none of which jsdom
 * provides, and faking a rasteriser well enough to make the assertions mean
 * anything would be a larger fake than the code under test.
 *
 * The decode-and-parse half is covered where it can actually run: the parser in
 * `lib/import/__tests__/imageImport.test.ts`, and the whole wizard in real
 * Chromium in `e2e/import-export.spec.ts`.
 */
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tools/character-rom-editor/import/image",
}));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: jest.fn(), characterSets: [], loading: false, error: null }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  // The importers' previews, which are measured from when they appear.
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page } from "../image/Page";

function renderWizard() {
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
}

/**
 * Hand `file` to the wizard's hidden input.
 *
 * The change event is fired directly rather than going through
 * `userEvent.upload`, which honours the input's `accept` attribute and drops a
 * rejected extension before the handler ever sees it - which would make the
 * wizard's own validation untestable.
 */
function upload(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: ResizeObserverStub,
    configurable: true,
    writable: true,
  });
});

beforeEach(installCanvas2D);
afterEach(uninstallCanvas2D);

describe("the image import wizard", () => {
  it("asks for an image first", () => {
    renderWizard();
    expect(screen.getAllByText(/image/i).length).toBeGreaterThan(0);
  });

  it("cannot advance before an image has been read", () => {
    renderWizard();
    const next = screen.queryByRole("button", { name: /^next$/i });
    if (next) expect(next).toBeDisabled();
  });

  it("refuses a file that is not an image", async () => {
    renderWizard();

    upload(new File(["not an image"], "notes.txt", { type: "text/plain" }));

    await waitFor(() => expect(screen.getByText(/invalid file type/i)).toBeInTheDocument());
  });

  it("refuses a file over the size limit", async () => {
    renderWizard();

    // 10 MB is the cap; the content is irrelevant, only the reported size.
    const big = new File([new Uint8Array(1)], "huge.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 11 * 1024 * 1024 });
    upload(big);

    await waitFor(() => expect(screen.getByText(/file too large/i)).toBeInTheDocument());
  });

  it("names the accepted extensions in the rejection", async () => {
    renderWizard();

    upload(new File(["x"], "notes.txt", { type: "text/plain" }));

    // Telling the user what *is* accepted is the useful half of the message.
    await waitFor(() =>
      expect(screen.getByText(/invalid file type/i).textContent).toMatch(/\.png/),
    );
  });
});
