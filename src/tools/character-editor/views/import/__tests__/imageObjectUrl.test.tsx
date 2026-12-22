/**
 * The object URL the image importer shows a chosen file through.
 *
 * It was made for every file chosen and never let go: each new choice left
 * the one before it, and the file it holds, alive for as long as the page.
 */
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/tools/character-rom-editor/import/image",
}));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: jest.fn(), nameExists: async () => false, characterSets: [], loading: false, error: null }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

const SHEET = { width: 32, height: 16, data: new Uint8ClampedArray(32 * 16 * 4).fill(255) };
const loadImageData = jest.fn(async (_file: File): Promise<typeof SHEET> => SHEET);
jest.mock("@/tools/character-editor/lib/import/imageImport", () => ({
  ...jest.requireActual("@/tools/character-editor/lib/import/imageImport"),
  loadImageData: (file: File) => loadImageData(file),
  readImportOptionsFromPng: async () => null,
}));

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page } from "../image/Page";

const made: string[] = [];
const revoked: string[] = [];

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverStub, configurable: true, writable: true });
  Object.defineProperty(URL, "createObjectURL", {
    value: () => {
      made.push(`blob:sheet-${made.length + 1}`);
      return made[made.length - 1]!;
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", { value: (url: string) => revoked.push(url), configurable: true, writable: true });
});
beforeEach(() => {
  installCanvas2D();
  made.length = 0;
  revoked.length = 0;
  loadImageData.mockClear();
});
afterEach(uninstallCanvas2D);

function choose(name: string) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [new File(["x"], name, { type: "image/png" })], configurable: true });
  fireEvent.change(input);
}

const mount = () =>
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
// The whole importer page is rendered, which takes its time on a busy machine.
jest.setTimeout(60_000);
const loaded = () => screen.findByTitle("Horizontal gap between characters in source pixels", {}, { timeout: 20_000 });

describe("the image importer's object URL", () => {
  it("is let go when the image is changed for another", async () => {
    mount();
    choose("first.png");
    await loaded();
    expect(revoked).toEqual([]);

    // The page's way to another file: Change Image, then the choice.
    fireEvent.click(screen.getByRole("button", { name: "Change Image" }));
    expect(revoked).toEqual(["blob:sheet-1"]);
    choose("second.png");
    await loaded();

    expect(made).toEqual(["blob:sheet-1", "blob:sheet-2"]);
    expect(revoked).toEqual(["blob:sheet-1"]);
  });

  it("is let go when the page goes", async () => {
    const { unmount } = mount();
    choose("first.png");
    await loaded();

    unmount();

    expect(revoked).toEqual(["blob:sheet-1"]);
  });

  it("is let go when the file cannot be read after all", async () => {
    loadImageData.mockRejectedValueOnce(new Error("Failed to load image"));
    mount();

    choose("broken.png");

    expect(await screen.findByText("Failed to load image", {}, { timeout: 20_000 })).toBeInTheDocument();
    // The letting go follows the render that shows the message.
    await waitFor(() => expect(revoked).toEqual(["blob:sheet-1"]));
  });
});
