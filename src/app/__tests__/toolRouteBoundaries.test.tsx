/*
 * A page of a tool that fails shows its own failure, by name, with a retry.
 * Thirteen routes of the two ROM editors had no boundary of their own: a
 * failure in the PSF import or the compare view replaced the whole page with
 * the site's "This page hit an error", where the image import or the export
 * beside them said what had failed.
 */
import { render, screen } from "@testing-library/react";
import path from "node:path";
import type { ComponentType, ReactNode } from "react";

// What a tool wrapper sets up (its database checks, its agent tools) is not the subject here.
jest.mock("@/tools/binary-editor/components/BinaryEditorToolWrapper", () => ({
  BinaryEditorToolWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
jest.mock("@/tools/character-editor/components/CharacterEditorToolWrapper", () => ({
  CharacterEditorToolWrapper: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

/** Each route, the view it renders, and the heading its failure carries. */
const ROUTES: [route: string, view: string, title: string, message: string][] = [
  ["binary-rom-editor/add", "@/tools/binary-editor/views/add/Page", "Create View Error", "The create view encountered an error."],
  ["binary-rom-editor/compare", "@/tools/binary-editor/views/compare/Page", "Compare View Error", "The compare view encountered an error."],
  ["binary-rom-editor/export-all", "@/tools/binary-editor/views/export-all/Page", "Export Error", "The export encountered an error."],
  ["binary-rom-editor/import", "@/tools/binary-editor/views/import/Page", "Import View Error", "The import view encountered an error."],
  ["binary-rom-editor/shared", "@/tools/binary-editor/views/shared/Page", "Shared Binary Error", "That shared binary could not be opened."],
  ["character-rom-editor/add", "@/tools/character-editor/views/add/Page", "Create View Error", "The create view encountered an error."],
  ["character-rom-editor/export-all", "@/tools/character-editor/views/export-all/Page", "Export Error", "The export encountered an error."],
  ["character-rom-editor/import", "@/tools/character-editor/views/import/Page", "Import Error", "The import encountered an error."],
  ["character-rom-editor/import/bdf", "@/tools/character-editor/views/import/bdf/Page", "BDF Import Error", "The BDF import encountered an error."],
  ["character-rom-editor/import/binary", "@/tools/character-editor/views/import/binary/Page", "Binary ROM Import Error", "The binary ROM import encountered an error."],
  ["character-rom-editor/import/font", "@/tools/character-editor/views/import/font/Page", "Font Import Error", "The font import encountered an error."],
  ["character-rom-editor/import/json", "@/tools/character-editor/views/import/json/Page", "JSON Import Error", "The JSON import encountered an error."],
  ["character-rom-editor/import/psf", "@/tools/character-editor/views/import/psf/Page", "PSF Import Error", "The PSF import encountered an error."],
  ["character-rom-editor/import/text", "@/tools/character-editor/views/import/text/Page", "Code Import Error", "The code import encountered an error."],
  ["character-rom-editor/shared", "@/tools/character-editor/views/shared/Page", "Shared Character Set Error", "That shared character set could not be opened."],
];

describe("a tool route whose page fails", () => {
  beforeEach(() => {
    // React reports the error it caught, and the boundary logs it: neither is what is checked.
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(ROUTES)("%s shows the failure in the page, by name, with a retry", (route, view, title, message) => {
    jest.doMock(view, () => ({
      Page: () => {
        throw new Error("the view failed");
      },
    }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- the view is mocked just before its route is loaded
    const Route = (require(path.join(process.cwd(), "src/app/tools", route, "page.tsx")) as { default: ComponentType }).default;

    render(<Route />);

    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    // The sentence that names what failed; a hint may follow it in the same paragraph.
    expect(screen.getByText((text) => text.startsWith(message))).toBeInTheDocument();
    expect(screen.getAllByText("the view failed").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Try Again" })).toBeInTheDocument();
  });
});
