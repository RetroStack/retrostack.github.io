/**
 * The file route, /tools/schematics/view/?file=<id>, as Files opens a project, over a real
 * in-memory file system.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import type { FileSystem } from "@/core/vfs/lib/FileSystem";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { readProjectIndex } from "@/tools/schematics/lib/readProjectIndex";
import { readProjectFiles } from "@/tools/schematics/lib/import/readProjectFiles";
import { readProjectFile, saveImportedProject, seedHostedProjects } from "@/tools/schematics/lib/storage/projectFiles";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { readMini } from "@/tools/schematics/testing/miniProject";
import { Page } from "@/tools/schematics/views/view/Page";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => <div data-testid="site-header" /> }));
jest.mock("@/tools/schematics/components/viewer/CanvasView", () => ({
  CanvasView: ({ label }: { label: string }) => <canvas aria-label={label} />,
}));

const replace = jest.fn();
let search = new URLSearchParams();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace, prefetch: jest.fn() }), useSearchParams: () => search }));

let fs: FileSystem;

beforeEach(async () => {
  fs = await createMemoryFileSystem();
  setFileSystem(fs);
  replace.mockReset();
  downloads.length = 0;
});

afterEach(() => setFileSystem(null));

/** Opens the route for a file, with the rest of the query as a link would carry it. */
function openFile(fileId: string, rest = "") {
  const query = `file=${encodeURIComponent(fileId)}${rest ? `&${rest}` : ""}`;
  search = new URLSearchParams(query);
  window.history.replaceState(null, "", `/tools/schematics/view/?${query}`);
  return render(<Page />);
}

describe("opening a project file", () => {
  it("shows an imported project here, under its title, in the view its link describes", async () => {
    const mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    const node = await saveImportedProject(fs, mini);
    openFile(node.id, "panels=sheets");
    expect(await screen.findByRole("region", { name: "Schematic" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Mini fixture");
    // The link's view was read with the file: the inspector starts closed.
    expect(screen.getByRole("button", { name: "Inspector", pressed: false })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  /*
   * The import page takes "a .kicad.json", and the viewer gave none out.
   */
  it("downloads the project's file from the header, and what is saved imports again", async () => {
    const mini = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini.zip" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
    const node = await saveImportedProject(fs, mini);
    openFile(node.id);
    fireEvent.click(await screen.findByRole("button", { name: "Download Project File" }));

    await waitFor(() => expect(downloads).toHaveLength(1));
    const { name, blob } = downloads[0]!;
    expect(name).toBe("Mini fixture.kicad.json");
    const read = await readProjectFiles([new File([new TextDecoder().decode(await blob.arrayBuffer())], name)]);
    expect(read).toEqual({ kind: "document", name, document: (await readProjectFile(fs, node.id)).document });
  });

  it("sends a hosted project's file on to the project's own address, keeping the view", async () => {
    await seedHostedProjects(fs, readProjectIndex());
    const node = fs.stat("/KiCad Projects/TRS-80 Model I Rev G.kicad.json")!;
    openFile(node.id, "select=ref%3AZ40&side=back");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/tools/schematics/trs80-model-i-g-e1/?select=ref%3AZ40&side=back"));
  });

  it("says when the file is not in this browser's files, with a way back", async () => {
    openFile("gone");
    expect(await screen.findByRole("alert")).toHaveTextContent("This project file is not in this browser's files.");
    expect(screen.getByRole("link", { name: "Back to the projects" })).toHaveAttribute("href", "/tools/schematics");
  });

  it("says when the file holds something other than a KiCad project", async () => {
    const node = await fs.writeFile("/KiCad Projects/odd.kicad.json", { encoding: "json", data: { kind: "retrostack-chiptune-song" } }, { createParents: true, typeId: "kicad-project" });
    openFile(node.id);
    expect(await screen.findByRole("alert")).toHaveTextContent("This is not a KiCad project file.");
  });
});
