/**
 * What every import wizard has around its steps: the site's header and
 * footer, a way back, its title and its three steps. Five of the six pasted
 * that chrome; all six get it from `ImportWizardLayout`.
 */
let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/import",
}));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: jest.fn(), nameExists: async () => false, characterSets: [], loading: false, error: null }),
}));
// The real parser starts a worker through import.meta, which Jest cannot load.
jest.mock("@/tools/character-editor/lib/import/fontImport", () => ({
  FontParseController: class {
    parse = () => new Promise(() => {});
    cancel = jest.fn();
    isCancelled = () => false;
  },
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => <footer data-testid="site-footer" /> }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

import { render, screen, waitFor, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { setCharacterEditorNavData } from "@/core/lib/rom/handoff";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page as BdfImport } from "../bdf/Page";
import { Page as PsfImport } from "../psf/Page";
import { Page as BinaryImport } from "../binary/Page";
import { Page as FontImport } from "../font/Page";
import { Page as ImageImport } from "../image/Page";
import { Page as TextImport } from "../text/Page";

function renderPage(node: React.ReactElement) {
  return render(<ToolProvider config={characterEditorConfig}>{node}</ToolProvider>);
}

/** The step indicator's steps as it names them, and the one it marks as the current one. */
function steps(main: HTMLElement) {
  const items = within(within(main).getByRole("list", { name: "Progress" })).getAllByRole("listitem");
  const label = (item: HTMLElement) => within(item).getByText(/^Step \d+: /).textContent!.replace(/^Step \d+: |, done$/g, "");
  return { labels: items.map(label), current: items.filter((item) => item.getAttribute("aria-current") === "step").map(label) };
}

beforeEach(() => {
  installCanvas2D();
  searchParams = new URLSearchParams();
});
afterEach(uninstallCanvas2D);

describe.each([
  ["BDF", BdfImport, "Import BDF Font", "Import characters from X11 Bitmap Distribution Format font files", ["Upload", "Configure", "Metadata"]],
  ["PSF", PsfImport, "Import PSF Font", "Import characters from Linux PC Screen Font files", ["Upload", "Configure", "Metadata"]],
  ["binary", BinaryImport, "Import Binary ROM", null, ["Upload", "Metadata", "Configure"]],
  ["font", FontImport, "Import from Font", null, ["Configure", "Metadata", "Save"]],
  ["image", ImageImport, "Import from Image", null, ["Configure", "Metadata", "Save"]],
  ["text", TextImport, "Import from Code", null, ["Configure", "Metadata", "Save"]],
] as const)("the %s wizard", (_name, Page, title, subtitle, labels) => {
  it("stands between the site's header and footer, with a way back, its title and its steps", () => {
    renderPage(<Page />);
    const main = screen.getByRole("main");

    // Header, the wizard, footer: in that order, and nothing else beside them.
    const page = main.parentElement as HTMLElement;
    expect([...page.children].map((child) => child.tagName)).toEqual(["HEADER", "MAIN", "FOOTER"]);

    const back = within(main).getByRole("link", { name: "Back to Import" });
    expect(back).toHaveAttribute("href", "/tools/character-rom-editor/import");
    expect(back.className).toContain("hover:text-retro-cyan");

    expect(within(main).getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    const lines = [...(back.parentElement as HTMLElement).querySelectorAll("p")].map((line) => line.textContent);
    expect(lines).toEqual(subtitle ? [subtitle] : []);

    expect(steps(main)).toEqual({ labels: [...labels], current: [labels[0]] });
  });
});

describe("the binary wizard, opened from the Binary ROM Editor", () => {
  // Sixty-four bytes from 0xD000, as the editor hands a region over: the end is the first byte after it.
  const region = { data: btoa(String.fromCharCode(...new Array(64).fill(0xaa))), fileName: "kernal.bin", width: 8, height: 8, sourceOffset: 0xd000, sourceEndOffset: 0xd040 };

  /*
   * The link led to the editor's bare address. The file had been consumed on
   * the way here, so the way back opened an empty document.
   */
  it("leads back to the document the region is from, with the region's bytes named", async () => {
    searchParams = new URLSearchParams("source=binary-editor");
    setCharacterEditorNavData({ ...region, documentId: "doc-1" });
    renderPage(<BinaryImport />);
    const main = screen.getByRole("main");

    const back = await within(main).findByRole("link", { name: "Back to Binary Editor" });
    // The slash before the query is the exported site's; Next's link writes it there, and leaves it out under test.
    expect(back.getAttribute("href")).toMatch(/^\/tools\/binary-rom-editor\/edit\/?\?id=doc-1&highlight=0xD000-0xD03F$/);
  });

  it("leads back to the file that was kept, for a file the library does not hold, and to the library when none was", async () => {
    searchParams = new URLSearchParams("source=binary-editor");
    setCharacterEditorNavData({ ...region, fileKept: true });
    const kept = renderPage(<BinaryImport />);
    expect((await screen.findByRole("link", { name: "Back to Binary Editor" })).getAttribute("href")).toMatch(/^\/tools\/binary-rom-editor\/edit\/?\?return=1&highlight=0xD000-0xD03F$/);
    kept.unmount();

    setCharacterEditorNavData(region);
    renderPage(<BinaryImport />);
    expect((await screen.findByRole("link", { name: "Back to Binary Editor" })).getAttribute("href")).toMatch(/^\/tools\/binary-rom-editor\/?$/);
  });

  it("leads back to that editor, in its colour, and says which region it was handed", async () => {
    searchParams = new URLSearchParams("source=binary-editor");
    setCharacterEditorNavData(region);
    renderPage(<BinaryImport />);
    const main = screen.getByRole("main");

    await waitFor(() => expect(within(main).getByRole("heading", { level: 1, name: "Import from Binary Editor" })).toBeInTheDocument());

    const back = within(main).getByRole("link", { name: "Back to Binary Editor" });
    expect(back.getAttribute("href")).toMatch(/^\/tools\/binary-rom-editor\/?$/);
    expect(back.className).toContain("hover:text-retro-pink");
    expect(back.className).not.toContain("hover:text-retro-cyan");
    expect(within(main).queryByRole("link", { name: "Back to Import" })).toBeNull();
    expect(within(main).getByText("Region at offset 0xD000 - 0xD03F")).toBeInTheDocument();
    // The file is already there, so the wizard starts on its second step.
    expect(steps(main).current).toEqual(["Metadata"]);
  });
});
