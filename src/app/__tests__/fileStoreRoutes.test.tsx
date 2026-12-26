/*
 * The pages that keep nothing but files recover from a damaged file store.
 *
 * The file store reports damage from any file operation, and the dialog that
 * recovers from it was shown only by the pages with a tool configuration:
 * the two ROM editors and Chiptune Studio. Files, and the KiCad Viewer's
 * library, file view and import, read the same store and showed nothing.
 */
import { act, render, screen } from "@testing-library/react";
import path from "node:path";
import type { ComponentType } from "react";
import { sharedDatabaseCorruption } from "@/core/lib/storage/corruption";
import { FILE_SYSTEM_RESET_EFFECTS } from "@/core/vfs/lib/instance";

// The pages themselves are not the subject: each stands in as a line of text.
jest.mock("@/tools/files/views/Page", () => ({ Page: () => <p>the page</p> }));
jest.mock("@/tools/schematics/views/Page", () => ({ Page: () => <p>the page</p> }));
jest.mock("@/tools/schematics/views/view/Page", () => ({ Page: () => <p>the page</p> }));
jest.mock("@/tools/schematics/views/import/Page", () => ({ Page: () => <p>the page</p> }));
jest.mock("@/tools/schematics/components/viewer/ProjectViewer", () => ({ ProjectViewer: () => null }));

const ROUTES = ["files", "schematics", "schematics/view", "schematics/import"];

// eslint-disable-next-line @typescript-eslint/no-require-imports -- a route is loaded by its path, as Next does
const routeAt = (route: string) => (require(path.join(process.cwd(), "src/app/tools", route, "page.tsx")) as { default: ComponentType }).default;

describe("a route whose page keeps its work in Files", () => {
  afterEach(() => act(() => sharedDatabaseCorruption.clear()));

  it.each(ROUTES)("%s shows its page, and nothing over it while the file store is sound", (route) => {
    const Route = routeAt(route);
    render(<Route />);

    expect(screen.getByText("the page")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it.each(ROUTES)("%s shows the recovery dialog when the file store reports damage, saying what its reset deletes", (route) => {
    const Route = routeAt(route);
    render(<Route />);

    act(() => sharedDatabaseCorruption.setCorrupted("The backing store is damaged", "files"));

    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveTextContent("Database Error Detected");
    for (const effect of FILE_SYSTEM_RESET_EFFECTS) expect(dialog).toHaveTextContent(effect);
    expect(screen.getByRole("button", { name: "Download Everything in Files" })).toBeInTheDocument();
  });
});
