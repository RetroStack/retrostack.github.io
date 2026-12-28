import { reportLines } from "@/tools/schematics/lib/import/reportSummary";
import { readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { AnnotationCard } from "@/tools/schematics/components/viewer/AnnotationCard";
import { CaptureView } from "@/tools/schematics/components/viewer/CaptureView";
import { Inspector } from "@/tools/schematics/components/viewer/Inspector";
import type { Annotation, WaveformAnnotation } from "@/tools/schematics/lib/annotations/annotationTypes";
import { createAnchorResolver } from "@/tools/schematics/lib/annotations/resolveAnchors";
import { buildBundle } from "@/tools/schematics/lib/kicad/bundle/buildBundle";
import { DEFAULT_DRAWING_SHEET } from "@/tools/schematics/lib/kicad/wks/defaultDrawingSheet";
import { loadProject } from "@/tools/schematics/lib/viewer/loadProject";
import { readMini } from "@/tools/schematics/testing/miniProject";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";

const REV_G_ANNOTATIONS = path.join(process.cwd(), "public/data/schematics/trs80-model-i-g-e1/annotations");
const revG = (file: string): unknown => JSON.parse(readFileSync(path.join(REV_G_ANNOTATIONS, file), "utf8"));

const NOTE: Annotation = { id: "clock", kind: "note", title: "Clock source", text: "Divided\nby six", date: "2026-09-26", anchors: [{ ref: "R11", pin: "1" }] };

/** The mini project with an annotations folder served from memory. */
async function loadWithAnnotations(items: Annotation[], files: Record<string, unknown> = {}) {
  const bundle = await buildBundle({ id: "mini", name: "mini", source: { kind: "directory", name: "mini" }, read: readMini, defaultDrawingSheet: DEFAULT_DRAWING_SHEET });
  return loadProject({
    bundle: async (file) => JSON.parse(bundle.files.get(file)!) as unknown,
    annotations: {
      read: async (file) => (file === "index.json" ? { formatVersion: 1, kind: "annotations", items } : files[file]),
      url: (file) => `/data/schematics/mini/annotations/${file}`,
    },
  });
}

describe("AnnotationCard", () => {
  it("labels the kind, title and date, keeping the text's line breaks", () => {
    render(<AnnotationCard annotation={NOTE} anchors={[{ anchor: NOTE.anchors[0]! }]} />);
    expect(screen.getByText("Note")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Clock source" })).toBeInTheDocument();
    expect(screen.getByText("2026-09-26")).toBeInTheDocument();
    expect(screen.getByText(/Divided/)).toHaveClass("whitespace-pre-line");
    expect(screen.queryByText("synthetic")).not.toBeInTheDocument();
  });

  it("marks made-up data as synthetic", () => {
    const capture = { id: "c", kind: "waveform", title: "Clock", capture: "captures/c.json", provenance: "synthetic", channels: [] } satisfies Annotation;
    render(<AnnotationCard annotation={capture} anchors={[]} />);
    expect(screen.getByText("synthetic")).toBeInTheDocument();
  });

  it("selects an anchor's net when it is clicked, and cannot be clicked without a handler", () => {
    const onAnchor = jest.fn();
    const { rerender } = render(<AnnotationCard annotation={NOTE} anchors={[{ anchor: NOTE.anchors[0]!, channel: "C1" }]} onAnchor={onAnchor} />);
    fireEvent.click(screen.getByRole("button", { name: "C1 → R11:1" }));
    expect(onAnchor).toHaveBeenCalledWith({ ref: "R11", pin: "1" });
    rerender(<AnnotationCard annotation={NOTE} anchors={[{ anchor: NOTE.anchors[0]! }]} />);
    expect(screen.getByRole("button", { name: "R11:1" })).toBeDisabled();
  });

  it("shows an anchor the design no longer has as one that cannot be followed, and says why", () => {
    // A click on such an anchor did nothing, with nothing to say that it could not.
    const onAnchor = jest.fn();
    const gone = { ref: "R99", pin: "1" };
    const note: Annotation = { ...NOTE, anchors: [NOTE.anchors[0]!, gone] };
    const resolve = (anchor: (typeof note.anchors)[number]) =>
      "ref" in anchor && anchor.ref === "R99" ? ({ ok: false, reason: "no pin R99:1 in the schematic or on the board" } as const) : ({ ok: true, target: { sch: 0 } } as const);

    render(<AnnotationCard annotation={note} anchors={note.anchors.map((anchor) => ({ anchor }))} onAnchor={onAnchor} resolve={resolve} />);

    const missing = screen.getByRole("button", { name: /R99:1/ });
    expect(missing).toBeDisabled();
    expect(missing).toHaveAttribute("title", "no pin R99:1 in the schematic or on the board");
    expect(missing).toHaveTextContent("not in the design");
    fireEvent.click(missing);
    expect(onAnchor).not.toHaveBeenCalled();

    // One that is there is followed as before, and says nothing more.
    const present = screen.getByRole("button", { name: "R11:1" });
    expect(present).toBeEnabled();
    expect(present).not.toHaveAttribute("title");
    fireEvent.click(present);
    expect(onAnchor).toHaveBeenCalledWith({ ref: "R11", pin: "1" });
  });

  it("shows a picture from the project's own files, and none when the project keeps none", () => {
    const picture = { id: "p", kind: "image", title: "Scope screen", image: "images/p.png", provenance: "measured", anchors: [] } satisfies Annotation;
    const { rerender } = render(<AnnotationCard annotation={picture} anchors={[]} imageUrl={(file) => `/data/schematics/x/annotations/${file}`} />);
    expect(screen.getByRole("img", { name: "Scope screen" })).toHaveAttribute("src", "/data/schematics/x/annotations/images/p.png");
    rerender(<AnnotationCard annotation={picture} anchors={[]} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("CaptureView", () => {
  const capture = (revG("index.json") as { items: Annotation[] }).items.find((item): item is WaveformAnnotation => item.id === "z80-clock")!;

  it("draws a capture read through the project's reader, naming a probe the design lacks", async () => {
    const loaded = await loadWithAnnotations([capture], { [capture.capture]: revG(capture.capture) });
    renderInView(<CaptureView loaded={loaded} annotation={capture} resolve={createAnchorResolver(loaded)} />, storeFor(loaded));
    expect(await screen.findByRole("img", { name: `Oscilloscope capture: ${capture.title}` })).toBeInTheDocument();
    expect(screen.getByText(/Simulated example/)).toBeInTheDocument();
    expect(screen.getByText(/is not in the design/)).toBeInTheDocument();
  });

  it("says so when the project keeps no captures", async () => {
    const loaded = await loadMiniProject();
    renderInView(<CaptureView loaded={loaded} annotation={capture} resolve={createAnchorResolver(loaded)} />, storeFor(loaded));
    expect(await screen.findByText("This project keeps no captures")).toBeInTheDocument();
  });
});

describe("Inspector", () => {
  beforeAll(() => {
    // jsdom has no layout, so it has no scrollIntoView either.
    Element.prototype.scrollIntoView = jest.fn();
  });

  it("explains how to select while nothing is, and lists the project's notes", async () => {
    const loaded = await loadWithAnnotations([NOTE]);
    renderInView(<Inspector loaded={loaded} />, storeFor(loaded));
    expect(screen.getByText(/Click a pin, wire, label, pad or track/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Notes and captures in this project" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Clock source" })).toBeInTheDocument();
  });

  it("marks, in the project's notes, an anchor the design does not have, with the resolver's own reason", async () => {
    const stale: Annotation = { id: "old", kind: "note", title: "Old probe point", text: "", anchors: [{ ref: "R99", pin: "1" }, { net: "NO_SUCH_NET" }, NOTE.anchors[0]!] };
    const loaded = await loadWithAnnotations([stale]);
    renderInView(<Inspector loaded={loaded} />, storeFor(loaded));
    const card = screen.getByRole("heading", { name: "Old probe point" }).closest("article") as HTMLElement;

    const pin = within(card).getByRole("button", { name: /R99:1/ });
    expect(pin).toBeDisabled();
    expect(pin).toHaveAttribute("title", "no pin R99:1 in the schematic or on the board");
    const net = within(card).getByRole("button", { name: /NO_SUCH_NET/ });
    expect(net).toBeDisabled();
    expect(net).toHaveAttribute("title", "no net NO_SUCH_NET");
    expect(within(card).getAllByText(/not in the design/)).toHaveLength(2);
    // The anchor the design does have is still one to follow.
    expect(within(card).getByRole("button", { name: "R11:1" })).toBeEnabled();
  });

  it("lists the selection, and the notes on it beside the tables", async () => {
    const loaded = await loadWithAnnotations([NOTE]);
    const store = storeFor(loaded);
    renderInView(<Inspector loaded={loaded} />, store);
    const net = loaded.netlist.nets.find((candidate) => candidate.nodes.some((node) => node.ref === "R11" && node.pin === "1"))!;
    act(() => store.getState().pickNet("schematic", net.id, "replace", "external"));
    const inspector = screen.getByRole("region", { name: "Net inspector" });
    expect(within(inspector).getByText("1 item selected")).toBeInTheDocument();
    expect(within(screen.getByLabelText("Notes and captures")).getByRole("heading", { name: "Clock source" })).toBeInTheDocument();
  });

  it("copies the tables as tab-separated text, and prints them", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const print = jest.spyOn(window, "print").mockImplementation(() => undefined);
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    renderInView(<Inspector loaded={loaded} />, store);
    act(() => store.getState().pickDevice("schematic", "R11", "replace", "external"));
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    // Said, too: a button whose words change under the focus is not read out again.
    expect(within(screen.getByRole("region", { name: "Net inspector" })).getByRole("status")).toHaveTextContent("The tables were copied.");
    expect(writeText.mock.calls[0]![0]).toMatch(/^Net\tRef\tUnit\tPin\tPin name\tType\tSheet/);
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(print).toHaveBeenCalled();
    print.mockRestore();
  });

  it("says the copy failed when the browser refuses the clipboard", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: jest.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")) },
      configurable: true,
    });
    const loaded = await loadMiniProject();
    const store = storeFor(loaded);
    renderInView(<Inspector loaded={loaded} />, store);
    act(() => store.getState().pickDevice("schematic", "R11", "replace", "external"));

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    expect(await screen.findByRole("button", { name: "Copy failed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
    expect(within(screen.getByRole("region", { name: "Net inspector" })).getByRole("status")).toHaveTextContent("The tables could not be copied.");
  });
});

/*
 * What the import skipped and where the schematic and the board disagree was
 * shown once, on the import page, and for a hosted project never.
 */
describe("the inspector with nothing selected", () => {
  it("has the import's notes, counted, for a project whose import had something to say", async () => {
    const loaded = await loadMiniProject(true);
    renderInView(<Inspector loaded={loaded} />, storeFor(loaded));

    const lines = reportLines(loaded.importReport!);
    expect(lines.length).toBeGreaterThan(0);
    const notes = screen.getByText(`Import notes (${lines.length})`).closest("details")!;
    for (const line of lines) expect(within(notes).getByText(line)).toBeInTheDocument();
    expect(within(notes).getAllByRole("listitem")).toHaveLength(lines.length);
  });

  it("says nothing of the import where it had nothing to say, or left no report", async () => {
    const loaded = await loadMiniProject(true);
    const nothing = { ...loaded.importReport!, warnings: [], hierarchy: [], crossref: [], skipped: {} };
    expect(reportLines(nothing)).toEqual([]);
    const quiet = renderInView(<Inspector loaded={{ ...loaded, importReport: nothing }} />, storeFor(loaded));
    expect(screen.queryByText(/Import notes/)).toBeNull();
    quiet.unmount();

    renderInView(<Inspector loaded={{ ...loaded, importReport: undefined }} />, storeFor(loaded));
    expect(screen.queryByText(/Import notes/)).toBeNull();
  });
});
