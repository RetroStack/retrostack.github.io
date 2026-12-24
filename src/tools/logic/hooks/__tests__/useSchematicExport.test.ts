/**
 * Exporting the sheet as SVG, PNG and PDF.
 *
 * The contract that matters is the framing: an export covers the whole
 * schematic at scale 1, framed on the content bounds rather than on whatever
 * the canvas happens to be panned to, and it omits the grid, the interaction
 * layer and the selection handles. Everything below asserts that on the
 * document actually handed to the download.
 *
 * jsdom has no canvas and no image decoder, so the raster path is stubbed at
 * its two edges — `Image` and the canvas — and the SVG path, which needs
 * neither, runs for real.
 */
import { act, renderHook } from "@testing-library/react";
import { useSchematicExport } from "@/tools/logic/hooks/useSchematicExport";
import { EXPORT_EXCLUDE_ATTR, EXPORT_ROOT_ATTR } from "@/tools/logic/lib/svg-export";
import type { Bounds } from "@/tools/logic/lib/content-bounds";

const output = jest.fn(() => new Blob(["%PDF"], { type: "application/pdf" }));
const addImage = jest.fn();
jest.mock("jspdf", () => ({
  jsPDF: jest.fn().mockImplementation(function jsPDF(this: Record<string, unknown>, options: unknown) {
    Object.assign(this, { options, addImage, output });
  }),
}));

let downloaded: { blob: Blob; filename: string } | null = null;
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, filename: string) => {
    downloaded = { blob, filename };
  },
}));

/** A canvas SVG shaped like the real one: a grid to drop, a root to unwrap. */
function canvasSvg(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("style", "display: block");
  svg.setAttribute("width", "100%");

  const root = document.createElementNS("http://www.w3.org/2000/svg", "g");
  root.setAttribute(EXPORT_ROOT_ATTR, "true");
  root.setAttribute("transform", "translate(120, 40) scale(2.5)");

  const grid = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  grid.setAttribute(EXPORT_EXCLUDE_ATTR, "true");
  grid.setAttribute("id", "grid");
  root.appendChild(grid);

  const device = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  device.setAttribute("id", "device");
  root.appendChild(device);

  svg.appendChild(root);
  document.body.appendChild(svg);
  return svg;
}

const BOUNDS: Bounds = { minX: 100, minY: 50, maxX: 300, maxY: 150 };

function mount(
  svg: SVGSVGElement | null = canvasSvg(),
  bounds: Bounds | null = BOUNDS,
) {
  return renderHook(() =>
    useSchematicExport({ getSvg: () => svg, getContentBounds: () => bounds }),
  );
}

/**
 * The exported document, parsed back out of the downloaded blob.
 *
 * Parsed as HTML rather than as XML: jsdom's XML serializer writes the
 * namespace declaration twice — once for the element's own namespace and once
 * for the `xmlns` attribute the export sets explicitly — which its XML parser
 * then rejects as a duplicate attribute. The HTML parser handles SVG content
 * and keeps attribute casing, so the assertions below are on the real markup.
 */
async function exportedSvg(): Promise<SVGSVGElement> {
  const text = await downloaded!.blob.text();
  const host = document.createElement("div");
  host.innerHTML = text.slice(text.indexOf("<svg"));
  return host.querySelector("svg")!;
}

let toBlob: jest.Mock;
let toDataURL: jest.Mock;

beforeAll(() => {
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: () => "blob:svg" });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() });

  // jsdom's Image never loads anything; the hook waits on onload.
  Object.defineProperty(window, "Image", {
    configurable: true,
    value: class {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    },
  });

  toBlob = jest.fn((callback: (blob: Blob | null) => void) => callback(new Blob(["png"])));
  toDataURL = jest.fn(() => "data:image/png;base64,AAAA");
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => ({ drawImage: jest.fn(), scale: jest.fn(), fillRect: jest.fn() }),
  });
  Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", { configurable: true, value: toBlob });
  Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", { configurable: true, value: toDataURL });
});

beforeEach(() => {
  downloaded = null;
  document.body.innerHTML = "";
  jest.clearAllMocks();
});

describe("exporting SVG", () => {
  it("downloads an svg file", async () => {
    const { result } = mount();

    await act(async () => result.current.exportSVG({ format: "svg" }));

    expect(downloaded!.filename).toBe("schematic.svg");
    expect(downloaded!.blob.type).toBe("image/svg+xml;charset=utf-8");
  });

  it("writes a standalone document, not a fragment", async () => {
    const { result } = mount();

    await act(async () => result.current.exportSVG({ format: "svg" }));

    const text = await downloaded!.blob.text();
    // An SVG opened outside a browser needs its declaration and its namespace.
    expect(text.startsWith("<?xml")).toBe(true);
    expect(text).toContain("DOCTYPE svg");
    expect(text).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it("frames on the content, not on where the canvas is panned", async () => {
    const { result } = mount();

    await act(async () => result.current.exportSVG({ format: "svg", padding: 20 }));

    const svg = await exportedSvg();
    // 200x100 of content, plus 20 of padding on each side.
    expect(svg.getAttribute("viewBox")).toBe("80 30 240 140");
    expect(svg.getAttribute("width")).toBe("240");
    expect(svg.getAttribute("height")).toBe("140");
  });

  it("takes the padding it is given, and defaults to 20", async () => {
    const { result } = mount();

    await act(async () => result.current.exportSVG({ format: "svg", padding: 0 }));
    expect((await exportedSvg()).getAttribute("viewBox")).toBe("100 50 200 100");

    await act(async () => result.current.exportSVG({ format: "svg" }));
    expect((await exportedSvg()).getAttribute("viewBox")).toBe("80 30 240 140");
  });

  it("drops the grid and unwraps the pan-and-zoom transform", async () => {
    const { result } = mount();

    await act(async () => result.current.exportSVG({ format: "svg" }));

    const svg = await exportedSvg();
    // The grid is decoration; the transform is the viewer's pan, and baking it
    // in would export the schematic offset by wherever the user had scrolled.
    expect(svg.querySelector("#grid")).toBeNull();
    expect(svg.querySelector("#device")).not.toBeNull();
    expect(svg.querySelector(`[${EXPORT_ROOT_ATTR}]`)!.getAttribute("transform")).toBeNull();
  });

  it("paints a background, so the sheet is not transparent", async () => {
    const { result } = mount();

    await act(async () => result.current.exportSVG({ format: "svg" }));

    const first = (await exportedSvg()).firstElementChild!;
    expect(first.tagName).toBe("rect");
    expect(first.getAttribute("fill")).toBeTruthy();
    expect(first.getAttribute("width")).toBe("240");
  });

  it("leaves the live canvas alone", async () => {
    const svg = canvasSvg();
    const { result } = mount(svg);

    await act(async () => result.current.exportSVG({ format: "svg" }));

    // The export works on a clone; stripping the real canvas would blank the
    // editor the moment someone exported.
    expect(svg.querySelector("#grid")).not.toBeNull();
    expect(svg.querySelector(`[${EXPORT_ROOT_ATTR}]`)!.getAttribute("transform")).toContain("scale");
  });
});

describe("exporting PNG", () => {
  it("rasterises and downloads a png", async () => {
    const { result } = mount();

    await act(async () => result.current.exportPNG({ format: "png" }));

    expect(downloaded!.filename).toBe("schematic.png");
  });

  it("rasterises at the scale it is given, and defaults to 2", async () => {
    const { result } = mount();

    await act(async () => result.current.exportPNG({ format: "png", scale: 3 }));
    let canvas = toBlob.mock.instances.at(-1) as HTMLCanvasElement;
    expect(canvas.width).toBe(240 * 3);
    expect(canvas.height).toBe(140 * 3);

    await act(async () => result.current.exportPNG({ format: "png" }));
    canvas = toBlob.mock.instances.at(-1) as HTMLCanvasElement;
    expect(canvas.width).toBe(240 * 2);
  });

  it("reports a canvas that produced no blob rather than downloading nothing", async () => {
    toBlob.mockImplementationOnce((callback: (blob: Blob | null) => void) => callback(null));
    const { result } = mount();

    // In the reader's terms, with what to do: it said "Could not create PNG blob".
    await expect(act(async () => result.current.exportPNG({ format: "png" }))).rejects.toThrow(
      "Your browser could not draw the image; try SVG instead.",
    );
    expect(downloaded).toBeNull();
  });
});

describe("exporting PDF", () => {
  it("saves a landscape A4 by default", async () => {
    const { result } = mount();

    await act(async () => result.current.exportPDF({ format: "pdf" }));

    const { jsPDF } = jest.requireMock("jspdf") as { jsPDF: jest.Mock };
    expect(jsPDF).toHaveBeenCalledWith(
      expect.objectContaining({ orientation: "landscape", unit: "mm", format: "a4" }),
    );
    expect(output).toHaveBeenCalledWith("blob");
    expect(downloaded!.filename).toBe("schematic.pdf");
    expect(await downloaded!.blob.text()).toBe("%PDF");
  });

  it("uses the page size it is given", async () => {
    const { result } = mount();

    await act(async () => result.current.exportPDF({ format: "pdf", pageSize: "letter" }));

    const { jsPDF } = jest.requireMock("jspdf") as { jsPDF: jest.Mock };
    expect(jsPDF).toHaveBeenCalledWith(expect.objectContaining({ format: "letter" }));
  });

  it("sizes a custom page around the drawing itself", async () => {
    const { result } = mount();

    await act(async () =>
      result.current.exportPDF({ format: "pdf", pageSize: "custom", pixelsPerMm: 2 }),
    );

    const { jsPDF } = jest.requireMock("jspdf") as { jsPDF: jest.Mock };
    // 240x140 px at 2 px/mm is 120x70 mm, plus a 10 mm margin each side.
    expect(jsPDF).toHaveBeenCalledWith(expect.objectContaining({ format: [140, 90] }));
  });

  it("keeps a drawing taller than it is wide on its custom page", async () => {
    // 160x560 px with the padding, at 2 px/mm: 80x280 mm on a page of 100x300.
    // The page's sides were swapped to name the larger first, and the
    // drawing was then centred on the swapped page: 110 mm in from the left
    // of a page 100 mm wide, and 90 mm above its top.
    const tall: Bounds = { minX: 0, minY: 0, maxX: 120, maxY: 520 };
    const { result } = mount(canvasSvg(), tall);

    await act(async () => result.current.exportPDF({ format: "pdf", pageSize: "custom", pixelsPerMm: 2 }));

    expect(addImage.mock.calls[0].slice(2)).toEqual([10, 10, 80, 280]);
    const { jsPDF } = jest.requireMock("jspdf") as { jsPDF: jest.Mock };
    expect(jsPDF).toHaveBeenCalledWith(expect.objectContaining({ orientation: "portrait", format: [100, 300] }));
  });

  it("puts a wide drawing 10 mm in from each edge of its custom page", async () => {
    const { result } = mount();

    await act(async () => result.current.exportPDF({ format: "pdf", pageSize: "custom", pixelsPerMm: 2 }));

    const { jsPDF } = jest.requireMock("jspdf") as { jsPDF: jest.Mock };
    expect(jsPDF).toHaveBeenCalledWith(expect.objectContaining({ orientation: "landscape", format: [140, 90] }));
    expect(addImage.mock.calls[0].slice(2)).toEqual([10, 10, 120, 70]);
  });

  it("centres the drawing on the page", async () => {
    const { result } = mount();

    await act(async () => result.current.exportPDF({ format: "pdf", pixelsPerMm: 2 }));

    const [, , x, y, width, height] = addImage.mock.calls[0];
    expect(width).toBe(120);
    expect(height).toBe(70);
    expect(x).toBeCloseTo((297 - 120) / 2, 5);
    expect(y).toBeCloseTo((210 - 70) / 2, 5);
  });
});

describe("what it refuses", () => {
  it("says so when there is no canvas on screen", async () => {
    const { result } = mount(null);

    // It said "Could not find schematic SVG", which is the code's name for the canvas.
    await expect(act(async () => result.current.exportSVG({ format: "svg" }))).rejects.toThrow(
      "The schematic is not on the page. Close this dialog and try again.",
    );
  });

  it("says so when the sheet is empty", async () => {
    const { result } = mount(canvasSvg(), null);

    await expect(act(async () => result.current.exportSVG({ format: "svg" }))).rejects.toThrow(
      "The sheet is empty, so there is nothing to export.",
    );
  });

  it("clears the exporting flag even when the export fails", async () => {
    const { result } = mount(null);

    expect(result.current.isExporting).toBe(false);
    await expect(act(async () => result.current.exportPNG({ format: "png" }))).rejects.toThrow();

    // A stuck flag leaves the export button disabled for the rest of the
    // session, which is why every path is wrapped in a finally.
    expect(result.current.isExporting).toBe(false);
  });
});
