/**
 * The ROM export wizard's state machine.
 *
 * This is the whole of `plans/rom-export.md` in one hook: four steps, five
 * formats, single- and multi-ROM paths for each, filename coercion, URL
 * round-tripping and the one download site.
 *
 * Two decisions shape the suite:
 *
 * - **Assertions land on the downloaded bytes.** `triggerDownload` is the
 *   single place a Blob reaches the browser, so mocking it captures what the
 *   user would actually get - the format's magic bytes, the archive's entries,
 *   the final filename - rather than asserting an exporter was called.
 * - **The library is mocked, not seeded.** The hook calls
 *   `useCharacterLibrary()` with no arguments even though that hook accepts
 *   `{ storage }`, so there is no injection seam (reported, not fixed). A
 *   memory VFS would work but seeds 117 built-in sets from a 3.85 MB fixture
 *   per file; a mocked `getById` isolates the wizard's own logic instead.
 */
const pdfPages: number[] = [];
jest.mock("jspdf", () => ({
  jsPDF: class {
    constructor() {
      pdfPages.push(1);
    }
    addImage() {}
    addPage() {
      pdfPages[pdfPages.length - 1] += 1;
    }
    output() {
      return new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46])], { type: "application/pdf" });
    }
  },
}));

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

let searchParams = new URLSearchParams();
let libraryLoading = false;
const getById = jest.fn();
jest.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/export",
}));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ getById, loading: libraryLoading }),
}));

import { act, renderHook, waitFor } from "@testing-library/react";
import { unzipSync } from "fflate";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { serializeCharacterRom } from "@/core/lib/rom/codec";
import { useExportWizard } from "../useExportWizard";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import type { UseExportWizardReturn } from "../useExportWizard";
import { downloads, toasts } from "@/core/lib/__tests__/moduleMocks";

const sets = new Map<string, CharacterSet>();

function seed(id: string, name: string, characterCount = 4): CharacterSet {
  const set = createMockCharacterSet({ metadata: { name }, characterCount });
  sets.set(id, set);
  return set;
}

async function bytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

async function mount() {
  const view = renderHook(() => useExportWizard());
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
}

/** Mount, select `ids`, and stop on the export step with `format` chosen. */
async function ready(ids: string[], format?: UseExportWizardReturn["exportFormat"]) {
  const view = await mount();
  await act(async () => {
    await view.result.current.addRoms(ids);
  });
  if (format) {
    act(() => view.result.current.setExportFormat(format));
  }
  return view;
}

/** Narrow to the reference-sheet options and switch the output format. */
function setSheetOutput(result: { current: UseExportWizardReturn }, outputFormat: "png" | "pdf") {
  const options = result.current.formatOptions;
  if (options.format !== "reference-sheet") throw new Error("not on the reference-sheet format");
  act(() =>
    result.current.updateReferenceSheetOptions({
      referenceSheetOptions: { ...options.referenceSheetOptions, outputFormat },
    }),
  );
}

beforeEach(() => {
  installCanvas2D();
  searchParams = new URLSearchParams();
  libraryLoading = false;
  sets.clear();
  downloads.length = 0;
  toasts.length = 0;
  pdfPages.length = 0;
  window.history.replaceState(null, "", "/tools/character-rom-editor/export");
  getById.mockReset();
  getById.mockImplementation(async (id: string) => sets.get(id) ?? null);
});

afterEach(() => {
  uninstallCanvas2D();
});

describe("start-up", () => {
  it("finishes loading with nothing selected when the URL is bare", async () => {
    const { result } = await mount();
    expect(result.current).toMatchObject({
      loading: false,
      error: null,
      currentStep: 1,
      roms: [],
      exportFormat: "binary",
      isMultiRom: false,
      totalSize: 0,
    });
  });

  it("waits for the library rather than loading an empty selection", async () => {
    libraryLoading = true;
    const { result } = renderHook(() => useExportWizard());
    // Still loading: initialising against a library that has not resolved would
    // drop every id in the URL, since `getById` cannot answer yet.
    expect(result.current.loading).toBe(true);
    expect(result.current.roms).toEqual([]);
  });

  it("says how many sets named in the link are gone, instead of quietly exporting fewer", async () => {
    // A link kept from last month. The sets it names that have since been
    // deleted were skipped without a word, and the export was simply smaller.
    seed("a", "Alpha");
    searchParams = new URLSearchParams("ids=a,gone-1,gone-2");

    const { result } = await mount();

    expect(result.current.roms.map((rom) => rom.id)).toEqual(["a"]);
    expect(toasts).toEqual([{ kind: "warning", message: "2 character sets in this link no longer exist." }]);
  });

  it("does not say it again each time the selection is read with the same sets missing", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    searchParams = new URLSearchParams("ids=a,gone");
    const { result } = await mount();
    toasts.length = 0;

    await act(async () => {
      await result.current.addRoms(["b"]);
    });

    expect(toasts.filter((toast) => toast.kind === "warning")).toEqual([]);
  });

  it("says it in the singular for one", async () => {
    seed("a", "Alpha");
    searchParams = new URLSearchParams("ids=a,gone");

    await mount();

    expect(toasts).toEqual([{ kind: "warning", message: "1 character set in this link no longer exists." }]);
  });

  it("tells a set that could not be read from one that is gone", async () => {
    seed("a", "Alpha");
    getById.mockImplementation(async (id: string) => {
      if (id === "broken") throw new Error("The file store could not be opened.");
      return sets.get(id) ?? null;
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    searchParams = new URLSearchParams("ids=a,broken");

    const { result } = await mount();

    expect(result.current.roms.map((rom) => rom.id)).toEqual(["a"]);
    expect(toasts).toEqual([
      { kind: "error", message: "1 character set could not be read: The file store could not be opened." },
    ]);
    expect(getById).toHaveBeenCalledWith("broken", { rethrow: true });
    error.mockRestore();
  });

  it("says nothing when every set in the link is there", async () => {
    seed("a", "Alpha");
    searchParams = new URLSearchParams("ids=a");

    await mount();

    expect(toasts).toEqual([]);
  });

  it("restores ids, format, step and filename from the query string", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    searchParams = new URLSearchParams("ids=a,b&format=json&step=3&fn=chosen.json");

    const { result } = await mount();

    expect(result.current.currentStep).toBe(3);
    expect(result.current.exportFormat).toBe("json");
    expect(result.current.filename).toBe("chosen.json");
    expect(result.current.roms.map((rom) => rom.name)).toEqual(["Alpha", "Beta"]);
    expect(result.current.isMultiRom).toBe(true);
  });

  it("records where the user came from so the wizard can send them back", async () => {
    searchParams = new URLSearchParams("source=character-rom-editor");
    const { result } = await mount();
    expect(result.current.source).toBe("character-rom-editor");
    expect(result.current.backNavigation).toBeDefined();
  });

  it("skips an id the library does not have rather than failing the load", async () => {
    seed("a", "Alpha");
    searchParams = new URLSearchParams("ids=a,missing");

    const { result } = await mount();

    expect(result.current.roms.map((rom) => rom.id)).toEqual(["a"]);
    expect(result.current.error).toBeNull();
  });

  it("keeps going when a lookup throws", async () => {
    const failed = jest.spyOn(console, "error").mockImplementation(() => {});
    seed("b", "Beta");
    getById.mockImplementation(async (id: string) => {
      if (id === "a") throw new Error("storage is down");
      return sets.get(id) ?? null;
    });
    searchParams = new URLSearchParams("ids=a,b");

    const { result } = await mount();

    expect(result.current.roms.map((rom) => rom.id)).toEqual(["b"]);
    failed.mockRestore();
  });

  it("derives a filename from the restored ROMs when the URL carries none", async () => {
    seed("a", "Apple II");
    searchParams = new URLSearchParams("ids=a");
    const { result } = await mount();
    expect(result.current.filename).toBe("apple-ii.bin");
  });

  it("sums the selected ROMs' sizes", async () => {
    seed("a", "Alpha", 4);
    seed("b", "Beta", 6);
    searchParams = new URLSearchParams("ids=a,b");
    const { result } = await mount();
    // 8x8 glyphs, one byte per row.
    expect(result.current.totalSize).toBe((4 + 6) * 8);
  });
});

/*
 * The wizard was built to take raw binaries beside character sets, and to send
 * the user back to the Binary ROM Editor, and nothing could give it one: a
 * link's id was looked up among the character sets and nowhere else.
 */
describe("a binary document named in the link", () => {
  const KERNAL = new Uint8Array([0xa9, 0x00, 0x8d, 0x20, 0xd0, 0x60]);
  const readBinary = jest.fn(async (id: string) => (id === "bin-1" ? { name: "kernal", bytes: KERNAL } : null));

  async function mountFromBinaryEditor(query = "ids=bin-1&source=binary-rom-editor") {
    searchParams = new URLSearchParams(query);
    const view = renderHook(() => useExportWizard({ readBinary }));
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    return view;
  }

  beforeEach(() => readBinary.mockClear());

  it("is a raw binary among the ROMs, by its name and size, and is not looked up as a character set", async () => {
    const { result } = await mountFromBinaryEditor();

    expect(result.current.roms).toEqual([{ id: "bin-1", name: "kernal", characterCount: 0, size: 6, colorIndex: 0, type: "raw-binary", bytes: KERNAL }]);
    expect(getById).not.toHaveBeenCalled();
    expect(toasts).toEqual([]);
    expect(result.current.backNavigation).toEqual({ url: "/tools/binary-rom-editor", text: "Back to Binary ROM Editor" });
  });

  it("downloads as the bytes it holds", async () => {
    const { result } = await mountFromBinaryEditor("ids=bin-1&source=binary-rom-editor&step=4");
    await waitFor(() => expect(result.current.filename).toBe("kernal.bin"));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe("kernal.bin");
    expect([...(await bytes(downloads[0].blob))]).toEqual([...KERNAL]);
  });

  it("sits beside a character set in one image, in the link's order", async () => {
    const alpha = seed("a", "Alpha", 2);
    const { result } = await mountFromBinaryEditor("ids=a,bin-1&step=4");
    await waitFor(() => expect(result.current.roms.map((rom) => rom.type)).toEqual(["character-set", "raw-binary"]));

    await act(async () => {
      await result.current.executeExport();
    });

    expect([...(await bytes(downloads[0].blob))]).toEqual([...serializeCharacterRom(alpha.characters, alpha.config), ...KERNAL]);
  });

  it("is held at the options of a format made from character sets, and Download says why", async () => {
    const { result } = await mountFromBinaryEditor("ids=bin-1&format=png&step=3");

    expect(result.current.currentStep).toBe(3);
    expect(result.current.canGoNext).toBe(false);

    await act(async () => {
      await result.current.executeExport();
    });
    expect(downloads).toEqual([]);
    expect(toasts.map((toast) => toast.message)).toEqual(['"kernal" is a raw binary, and the PNG Image format is made from character sets: choose Binary ROM, or take it out of the export']);
  });

  it("is read from Files where nothing else is given: a file that is not a character ROM", async () => {
    const { createMemoryFileSystem, setFileSystem } = await import("@/core/vfs/lib/instance");
    const fs = await createMemoryFileSystem();
    setFileSystem(fs);
    await fs.writeFile("/Binary ROMs/basic v2.rom", { encoding: "bytes", data: new Uint8Array([1, 2, 3]) }, { createParents: true, typeId: "binary-rom", id: "bin-2" });
    const set = await fs.writeFile("/Character ROMs/pet.chr", { encoding: "bytes", data: new Uint8Array(16) }, { createParents: true, typeId: "character-rom" });
    const song = await fs.writeFile("/tune.rsong.json", { encoding: "json", data: {} }, { typeId: "song" });
    const { readRawBinary } = await import("@/tools/character-editor/lib/export/rawBinary");

    expect(await readRawBinary("bin-2")).toEqual({ name: "basic v2", bytes: new Uint8Array([1, 2, 3]) });
    // A character ROM is a character set, read by its cell size and not as bytes; a song holds no bytes at all.
    expect(await readRawBinary(set.id)).toBeNull();
    expect(await readRawBinary(song.id)).toBeNull();
    expect(await readRawBinary("nowhere")).toBeNull();
    setFileSystem(null);
  });
});

describe("ROM selection", () => {
  it("adds a ROM and colours it by position", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await mount();

    await act(async () => {
      await result.current.addRom("a");
    });
    await act(async () => {
      await result.current.addRom("b");
    });

    expect(result.current.roms.map((rom) => rom.colorIndex)).toEqual([0, 1]);
    expect(result.current.selectedRomIds).toEqual(["a", "b"]);
  });

  it("ignores a ROM that is already selected", async () => {
    seed("a", "Alpha");
    const { result } = await mount();

    await act(async () => {
      await result.current.addRom("a");
    });
    await act(async () => {
      await result.current.addRom("a");
    });

    expect(result.current.roms).toHaveLength(1);
  });

  it("tells the user when the ROM is not in the library", async () => {
    const { result } = await mount();
    await act(async () => {
      await result.current.addRom("ghost");
    });
    expect(toasts).toContainEqual({ kind: "error", message: "ROM not found" });
    expect(result.current.roms).toEqual([]);
  });

  it("adds several at once and reports how many", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await mount();

    await act(async () => {
      await result.current.addRoms(["a", "b"]);
    });

    expect(result.current.roms).toHaveLength(2);
    expect(toasts).toContainEqual({ kind: "success", message: "Added 2 ROMs" });
  });

  it("says ROM, not ROMs, for one", async () => {
    seed("a", "Alpha");
    const { result } = await mount();
    await act(async () => {
      await result.current.addRoms(["a"]);
    });
    expect(toasts).toContainEqual({ kind: "success", message: "Added 1 ROM" });
  });

  it("adds only the ones not already selected", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await mount();

    await act(async () => {
      await result.current.addRoms(["a"]);
    });
    toasts.length = 0;
    await act(async () => {
      await result.current.addRoms(["a", "b"]);
    });

    expect(result.current.selectedRomIds).toEqual(["a", "b"]);
    expect(toasts).toContainEqual({ kind: "success", message: "Added 1 ROM" });
  });

  it("does nothing when every id is already selected", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);
    toasts.length = 0;

    await act(async () => {
      await result.current.addRoms(["a"]);
    });

    expect(toasts).toEqual([]);
  });

  it("re-indexes the colours after a removal", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    seed("c", "Gamma");
    const { result } = await ready(["a", "b", "c"]);

    act(() => result.current.removeRom("b"));

    expect(result.current.roms.map((rom) => [rom.id, rom.colorIndex])).toEqual([
      ["a", 0],
      ["c", 1],
    ]);
    expect(result.current.loadedCharacterSets.has("b")).toBe(false);
  });

  it("moves a ROM and re-indexes the colours", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    seed("c", "Gamma");
    const { result } = await ready(["a", "b", "c"]);

    act(() => result.current.reorderRoms(2, 0));

    expect(result.current.roms.map((rom) => rom.id)).toEqual(["c", "a", "b"]);
    expect(result.current.roms.map((rom) => rom.colorIndex)).toEqual([0, 1, 2]);
    expect(result.current.selectedRomIds).toEqual(["c", "a", "b"]);
  });

  it("clears everything", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);

    act(() => result.current.clearRoms());

    expect(result.current.selectedRomIds).toEqual([]);
    expect(result.current.roms).toEqual([]);
    expect(result.current.loadedCharacterSets.size).toBe(0);
  });
});

describe("step navigation", () => {
  it("will not leave step 1 with nothing selected", async () => {
    const { result } = await mount();
    expect(result.current.canGoNext).toBe(false);
    act(() => result.current.goNext());
    expect(result.current.currentStep).toBe(1);
  });

  it("advances once a ROM is selected", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);

    expect(result.current.canGoNext).toBe(true);
    act(() => result.current.goNext());
    expect(result.current.currentStep).toBe(2);
  });

  it("stops at the last step", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);

    for (let i = 0; i < 5; i++) act(() => result.current.goNext());

    expect(result.current.currentStep).toBe(4);
  });

  it("needs a filename to leave the final step", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);
    act(() => result.current.goNext());
    act(() => result.current.goNext());
    act(() => result.current.goNext());
    expect(result.current.currentStep).toBe(4);

    act(() => result.current.setFilename(""));
    expect(result.current.canGoNext).toBe(false);
  });

  it("cannot go back from the first step", async () => {
    const { result } = await mount();
    expect(result.current.canGoBack).toBe(false);
    act(() => result.current.goBack());
    expect(result.current.currentStep).toBe(1);
  });

  it("goes back one step at a time", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);
    act(() => result.current.goToStep(1));
    act(() => result.current.goNext());
    act(() => result.current.goNext());
    act(() => result.current.goBack());
    expect(result.current.currentStep).toBe(2);
  });

  it("refuses to jump forward past the furthest step reached", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);

    act(() => result.current.goToStep(4));

    // Only completed steps are reachable; jumping to the end would skip the
    // format and options the export depends on.
    expect(result.current.currentStep).toBe(1);
  });

  it("always allows a jump back to the first step", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);
    act(() => result.current.goNext());
    act(() => result.current.goNext());
    act(() => result.current.goToStep(1));
    expect(result.current.currentStep).toBe(1);
  });

  it("labels the four steps", async () => {
    const { result } = await mount();
    expect(result.current.stepLabels).toHaveLength(4);
  });
});

/*
 * The options step showed why a layout could not be built and let the wizard
 * go on to Download with it. And a layout that needs two ROMs stayed chosen,
 * out of sight, once the second ROM was taken away.
 */
describe("a ROM layout that cannot be built", () => {
  const onOptions = async (ids: string[]) => {
    const view = await ready(ids, "binary");
    act(() => view.result.current.goToStep(1));
    act(() => view.result.current.goNext());
    act(() => view.result.current.goNext());
    expect(view.result.current.currentStep).toBe(3);
    return view;
  };

  it("holds the wizard on the options step, and lets it go once the layout fits", async () => {
    seed("x", "Big One", 512);
    seed("y", "Big Two", 512);
    const { result } = await onOptions(["x", "y"]);
    expect(result.current.canGoNext).toBe(true);

    act(() => result.current.updateBinaryOptions({ layoutOptions: { mode: "slot", slotSize: 2048, addressingDirection: "lsb", invertAddressBits: false, fillerByte: 0 } }));
    expect(result.current.canGoNext).toBe(false);
    act(() => result.current.goNext());
    expect(result.current.currentStep).toBe(3);

    act(() => result.current.updateBinaryOptions({ layoutOptions: { mode: "slot", slotSize: 4096, addressingDirection: "lsb", invertAddressBits: false, fillerByte: 0 } }));
    expect(result.current.canGoNext).toBe(true);
  });

  it("is not downloaded: Download says why and saves nothing", async () => {
    seed("x", "Big One", 512);
    seed("y", "Big Two", 512);
    const { result } = await ready(["x", "y"], "binary");
    act(() => result.current.updateBinaryOptions({ layoutOptions: { mode: "slot", slotSize: 2048, addressingDirection: "lsb", invertAddressBits: false, fillerByte: 0 } }));
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads).toEqual([]);
    expect(toasts).toContainEqual({ kind: "error", message: 'ROM "Big One" (4 KB) exceeds slot size (2 KB)' });
    error.mockRestore();
  });

  it("goes back to packing when a ROM is removed and the chosen layout needs more than are left", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await ready(["a", "b"], "binary");
    act(() => result.current.updateBinaryOptions({ layoutOptions: { mode: "interleaved", unit: "byte", padShorter: true, fillerByte: 0, swapByteOrder: false } }));

    act(() => result.current.removeRom("b"));

    expect(result.current.formatOptions).toMatchObject({ format: "binary", layoutOptions: { mode: "pack" } });
    expect(result.current.canGoNext).toBe(true);
  });

  it("keeps a layout that the ROMs left can still take", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    seed("c", "Gamma");
    const { result } = await ready(["a", "b", "c"], "binary");
    const slots = { mode: "slot" as const, slotSize: 4096, addressingDirection: "lsb" as const, invertAddressBits: false, fillerByte: 0xff };
    act(() => result.current.updateBinaryOptions({ layoutOptions: slots }));

    act(() => result.current.removeRom("c"));

    expect(result.current.formatOptions).toMatchObject({ format: "binary", layoutOptions: slots });
  });
});

/*
 * A set records how its ROM is stored: which side a row narrower than its
 * bytes is padded on, and which bit comes first. The export started from
 * right padding and the top bit first whatever the set said, so a set of
 * five-pixel characters stored the other way round (every built-in one is)
 * came out with its rows shifted, unless the layout was set by hand.
 */
describe("the byte layout an export starts from", () => {
  /** A set of five by seven characters stored as the built-in ones are. */
  function seedNarrow(id: string, name: string, config: Partial<CharacterSet["config"]> = {}) {
    const set = createMockCharacterSet({ metadata: { name }, characterCount: 2, config: { width: 5, height: 7, padding: "left", bitDirection: "msb", ...config } });
    // One row with its first pixel alone: the bit it lands on says which side was padded.
    set.characters[0]!.pixels[0] = [true, false, false, false, false];
    sets.set(id, set);
    return set;
  }

  it("is the first ROM's own", async () => {
    seedNarrow("n", "Narrow", { bitDirection: "lsb" });

    const { result } = await ready(["n"], "binary");

    expect(result.current.formatOptions).toMatchObject({ format: "binary", padding: "left", bitDirection: "lsb", byteOrder: "big" });
    expect(result.current.byteLayoutSettled).toBe(false);
  });

  it("writes the set's ROM as the set stores it, with nothing chosen", async () => {
    const set = seedNarrow("n", "Narrow");
    const { result } = await ready(["n"], "binary");

    await act(async () => {
      await result.current.executeExport();
    });

    expect([...(await bytes(downloads[0]!.blob))]).toEqual([...serializeCharacterRom(set.characters, set.config)]);
    // The first pixel of five, padded on the left of the byte: bit 4, where right padding puts it on bit 7.
    expect((await bytes(downloads[0]!.blob))[0]).toBe(0b00010000);
  });

  it("is the first ROM's for a source file too, and for a format chosen later", async () => {
    seedNarrow("n", "Narrow");
    const { result } = await ready(["n"], "binary");

    act(() => result.current.setExportFormat("source-code"));

    expect(result.current.formatOptions).toMatchObject({ format: "source-code", padding: "left", bitDirection: "msb" });
  });

  it("follows another ROM into first place", async () => {
    seedNarrow("n", "Narrow");
    seed("w", "Wide");
    const { result } = await ready(["n", "w"], "binary");
    expect(result.current.formatOptions).toMatchObject({ padding: "left" });

    act(() => result.current.removeRom("n"));

    expect(result.current.formatOptions).toMatchObject({ padding: "right", bitDirection: "msb" });
  });

  it("gives way to a layout that was chosen, whatever ROM is added after", async () => {
    seed("w", "Wide");
    seedNarrow("n", "Narrow");
    const { result } = await ready(["w"], "binary");
    act(() => result.current.updateBinaryOptions({ bitDirection: "lsb" }));

    await act(async () => {
      await result.current.addRoms(["n"]);
    });

    expect(result.current.formatOptions).toMatchObject({ padding: "right", bitDirection: "lsb" });
  });
});

/*
 * The size the wizard shows was the ROMs' bytes added up, whatever the layout:
 * two 32-byte ROMs in slots of 64 were "64 B" beside a file of 128. And for a
 * PNG or a source file it was called the file's size, which it is not.
 */
describe("the size the wizard shows", () => {
  it("is the file's for a binary, as the layout builds it", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await ready(["a", "b"], "binary");
    expect(result.current.sizeLine).toEqual({ label: "File Size", bytes: 64 });

    act(() => result.current.updateBinaryOptions({ layoutOptions: { mode: "slot", slotSize: 64, addressingDirection: "lsb", invertAddressBits: false, fillerByte: 0 } }));

    expect(result.current.sizeLine).toEqual({ label: "File Size", bytes: 128 });
    await act(async () => {
      await result.current.executeExport();
    });
    expect((await bytes(downloads[0]!.blob)).length).toBe(128);
    // The ROMs' own bytes, which an agent reads as totalSize, are what they were.
    expect(result.current.totalSize).toBe(64);
  });

  it("is the ROM data's for a format whose file is not the ROM", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "png");

    expect(result.current.sizeLine).toEqual({ label: "ROM Data Size", bytes: 32 });
  });
});

describe("ROMs that are stored differently from one another", () => {
  const narrow = (id: string, config: Partial<CharacterSet["config"]>) => {
    const set = createMockCharacterSet({ metadata: { name: id }, characterCount: 2, config: { width: 5, height: 7, padding: "left", bitDirection: "msb", ...config } });
    sets.set(id, set);
  };

  it("are named, since one layout is written for all of them", async () => {
    narrow("a", { padding: "left" });
    narrow("b", { padding: "right", bitDirection: "lsb" });

    const { result } = await ready(["a", "b"], "binary");

    expect(result.current.byteLayoutMismatch).toBe("These ROMs are stored with different padding and bit order. The export writes all of them with the layout chosen here.");
  });

  it("are not, where the difference shows in no byte: padding of characters a whole byte wide", async () => {
    sets.set("a", createMockCharacterSet({ metadata: { name: "a" }, config: { padding: "left" } }));
    sets.set("b", createMockCharacterSet({ metadata: { name: "b" }, config: { padding: "right" } }));

    const { result } = await ready(["a", "b"], "binary");

    expect(result.current.byteLayoutMismatch).toBeNull();
  });

  it("are not when they agree, nor when there is one", async () => {
    narrow("a", {});
    narrow("b", {});

    expect((await ready(["a", "b"], "binary")).result.current.byteLayoutMismatch).toBeNull();
  });
});

/*
 * The options step starts the byte layout from the first ROM's chip, and is
 * mounted afresh each time the wizard comes back to it. Whether that start has
 * been made, or overtaken by a choice, is kept here, where it outlives the step.
 */
describe("whether the byte layout is settled", () => {
  it("is not for a format just chosen, so the chip's layout is applied to it", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "binary");

    expect(result.current.byteLayoutSettled).toBe(false);
  });

  it("is once the padding, the bit order or the byte order is chosen", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "binary");

    act(() => result.current.updateBinaryOptions({ bitDirection: "lsb" }));

    expect(result.current.byteLayoutSettled).toBe(true);
  });

  it("is not by a change of the ROM layout, which is no part of it", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await ready(["a", "b"], "binary");

    act(() => result.current.updateBinaryOptions({ layoutOptions: { mode: "slot", slotSize: 64, addressingDirection: "lsb", invertAddressBits: false, fillerByte: 0 } }));

    expect(result.current.byteLayoutSettled).toBe(false);
  });

  it("is not again once another format is chosen, or another ROM takes first place", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await ready(["a", "b"], "binary");
    act(() => result.current.updateBinaryOptions({ padding: "left" }));
    expect(result.current.byteLayoutSettled).toBe(true);

    act(() => result.current.setExportFormat("source-code"));
    expect(result.current.byteLayoutSettled).toBe(false);

    act(() => result.current.updateSourceCodeOptions({ padding: "left" }));
    expect(result.current.byteLayoutSettled).toBe(true);
    act(() => result.current.removeRom("a"));
    expect(result.current.byteLayoutSettled).toBe(false);
  });

  it("stays settled when a ROM other than the first is removed", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await ready(["a", "b"], "binary");
    act(() => result.current.updateBinaryOptions({ padding: "left" }));

    act(() => result.current.removeRom("b"));

    expect(result.current.byteLayoutSettled).toBe(true);
  });
});

describe("format selection", () => {
  it("re-derives the filename extension for the chosen format", async () => {
    seed("a", "Apple II");
    const { result } = await ready(["a"]);

    act(() => result.current.setExportFormat("png"));
    expect(result.current.filename).toBe("apple-ii.png");

    // A reference sheet is a PNG unless a PDF is asked for; the name said ".pdf" for any.
    act(() => result.current.setExportFormat("reference-sheet"));
    expect(result.current.filename).toBe("apple-ii.png");

    act(() => result.current.setExportFormat("source-code"));
    expect(result.current.filename).toBe("apple-ii.h");
  });

  it("resets the options to that format's defaults", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);

    act(() => result.current.setExportFormat("source-code"));
    act(() => result.current.updateSourceCodeOptions({ language: "assembly" }));
    expect(result.current.formatOptions).toMatchObject({ language: "assembly" });

    act(() => result.current.setExportFormat("json"));
    act(() => result.current.setExportFormat("source-code"));

    // Re-picking the format is a reset, not a resume: a stale option carried
    // across a format switch would export something the user never chose.
    expect(result.current.formatOptions).toMatchObject({ language: "c-header" });
  });

  it("names the generated arrays after the first ROM", async () => {
    seed("a", "Apple II");
    const { result } = await ready(["a"], "source-code");
    expect(result.current.formatOptions).toMatchObject({
      cHeaderOptions: expect.objectContaining({ arrayName: expect.any(String) }),
    });
  });
});

describe("format options", () => {
  it("merges a partial update into the current options", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "binary");

    act(() => result.current.updateBinaryOptions({ padding: "left" }));

    expect(result.current.formatOptions).toMatchObject({
      format: "binary",
      padding: "left",
      bitDirection: "msb",
    });
  });

  it.each([
    ["binary", "updateSourceCodeOptions", { language: "assembly" }],
    ["json", "updatePngOptions", { multiRomOutput: "separate-zip" }],
    ["png", "updateBinaryOptions", { padding: "left" }],
    ["binary", "updateReferenceSheetOptions", { referenceSheetOptions: {} }],
    ["binary", "updateJsonOptions", { prettyPrint: false }],
  ] as const)("%s ignores %s", async (format, updater, patch) => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], format);
    const before = result.current.formatOptions;

    act(() => {
      (result.current[updater] as (options: object) => void)(patch);
    });

    // Each updater guards on the discriminant, so a stale panel firing after a
    // format switch cannot graft one format's fields onto another's options.
    expect(result.current.formatOptions).toBe(before);
  });

  it("takes an untyped update against whatever format is current", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "json");
    act(() => result.current.updateFormatOptions({ format: "json", prettyPrint: false }));
    expect(result.current.formatOptions).toMatchObject({ prettyPrint: false });
  });
});

describe("exporting", () => {
  it("refuses without a ROM", async () => {
    const { result } = await mount();
    await act(async () => {
      await result.current.executeExport();
    });
    expect(downloads).toEqual([]);
    expect(toasts).toContainEqual({
      kind: "error",
      message: "No ROMs selected or filename not set",
    });
  });

  it("refuses without a filename", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"]);
    act(() => result.current.setFilename(""));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads).toEqual([]);
  });

  it("downloads raw bytes for a binary export", async () => {
    seed("a", "Alpha", 4);
    const { result } = await ready(["a"], "binary");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe("alpha.bin");
    expect(await bytes(downloads[0].blob)).toHaveLength(4 * 8);
    expect(toasts).toContainEqual({ kind: "success", message: "Exported 1 ROM" });
  });

  it("concatenates both ROMs in a multi-ROM binary export", async () => {
    seed("a", "Alpha", 4);
    seed("b", "Beta", 4);
    const { result } = await ready(["a", "b"], "binary");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(await bytes(downloads[0].blob)).toHaveLength(2 * 4 * 8);
    expect(toasts).toContainEqual({ kind: "success", message: "Exported 2 ROMs" });
  });

  it("appends the extension the format requires", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "binary");
    act(() => result.current.setFilename("no-extension"));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("no-extension.bin");
  });

  it("leaves a filename that already carries the extension alone", async () => {
    seed("a", "Alpha");
    const { result } = await ready(["a"], "binary");
    act(() => result.current.setFilename("mine.bin"));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("mine.bin");
  });

  it("writes one JSON document for one ROM", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "json");

    await act(async () => {
      await result.current.executeExport();
    });

    const parsed = JSON.parse(await downloads[0].blob.text());
    expect(parsed.characterSet ?? parsed).toBeDefined();
    expect(downloads[0].name).toBe("alpha.json");
  });

  it("writes every ROM into one JSON document for a multi-ROM export", async () => {
    seed("a", "Alpha", 2);
    seed("b", "Beta", 2);
    const { result } = await ready(["a", "b"], "json");

    await act(async () => {
      await result.current.executeExport();
    });

    const parsed = JSON.parse(await downloads[0].blob.text());
    expect(parsed.characterSets).toHaveLength(2);
  });

  it("writes a C header", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha.h");
    expect(await downloads[0].blob.text()).toContain("const unsigned char");
  });

  it("swaps the extension when the language changes", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");
    act(() => result.current.updateSourceCodeOptions({ language: "assembly" }));

    await act(async () => {
      await result.current.executeExport();
    });

    // `.h` is replaced rather than appended - `alpha.h.asm` would be neither.
    expect(downloads[0].name).toBe("alpha.asm");
  });

  it("zips one source file per ROM when asked to keep them separate", async () => {
    seed("a", "Alpha", 2);
    seed("b", "Beta", 2);
    const { result } = await ready(["a", "b"], "source-code");
    act(() => result.current.updateSourceCodeOptions({ multiRomOutput: "separate-zip" }));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha-beta.zip");
    const zip = unzipSync(new Uint8Array(await downloads[0].blob.arrayBuffer()));
    expect(Object.keys(zip)).toHaveLength(2);
  });

  it("ignores separate-zip for a single ROM", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");
    act(() => result.current.updateSourceCodeOptions({ multiRomOutput: "separate-zip" }));

    await act(async () => {
      await result.current.executeExport();
    });

    // One ROM in an archive is packaging for its own sake.
    expect(downloads[0].name).toBe("alpha.h");
  });

  it("writes a PNG for one ROM", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "png");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha.png");
    expect([...(await bytes(downloads[0].blob)).slice(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });

  it("writes one combined PNG for several ROMs", async () => {
    seed("a", "Alpha", 2);
    seed("b", "Beta", 2);
    const { result } = await ready(["a", "b"], "png");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe("alpha-beta.png");
  });

  it("zips one PNG per ROM when asked to keep them separate", async () => {
    seed("a", "Alpha", 2);
    seed("b", "Beta", 2);
    const { result } = await ready(["a", "b"], "png");
    act(() => result.current.updatePngOptions({ multiRomOutput: "separate-zip" }));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha-beta.zip");
    const zip = unzipSync(new Uint8Array(await downloads[0].blob.arrayBuffer()));
    expect(Object.keys(zip)).toHaveLength(2);
  });

  it("suggests for a reference sheet the name its default, a PNG, is saved under", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "reference-sheet");

    // The name was ".pdf" whatever the sheet's output, which is a PNG unless
    // a PDF is asked for: ".pdf" on the page, ".png" among the downloads.
    expect(result.current.filename).toBe("alpha.png");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha.png");
    expect(pdfPages).toEqual([]);
  });

  it("writes a PDF when that is the chosen output", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "reference-sheet");
    setSheetOutput(result, "pdf");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha.pdf");
    expect(pdfPages).toEqual([1]);
  });

  it("puts every ROM on its own page of one PDF", async () => {
    seed("a", "Alpha", 2);
    seed("b", "Beta", 2);
    const { result } = await ready(["a", "b"], "reference-sheet");
    setSheetOutput(result, "pdf");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha-beta.pdf");
    expect(pdfPages).toEqual([2]);
  });

  it("zips one sheet per ROM when the output is a PNG", async () => {
    seed("a", "Alpha", 2);
    seed("b", "Beta", 2);
    const { result } = await ready(["a", "b"], "reference-sheet");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(downloads[0].name).toBe("alpha-beta.zip");
    const zip = unzipSync(new Uint8Array(await downloads[0].blob.arrayBuffer()));
    expect(Object.keys(zip)).toHaveLength(2);
  });

  it("reports an export that throws instead of leaving the button spinning", async () => {
    const failed = jest.spyOn(console, "error").mockImplementation(() => {});
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "binary");
    // A set that vanished between selection and export.
    act(() => result.current.removeRom("a"));
    act(() => result.current.setFilename("orphan.bin"));

    await act(async () => {
      await result.current.executeExport();
    });

    expect(result.current.exporting).toBe(false);
    failed.mockRestore();
  });

  it("clears the exporting flag after a successful run", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "binary");

    await act(async () => {
      await result.current.executeExport();
    });

    expect(result.current.exporting).toBe(false);
  });

  /*
   * The wizard said nothing once it had saved a file but a toast: the last
   * step looked as it had before Download. Its completion callback, the one
   * place that could have said more, held a comment.
   */
  describe("what was saved", () => {
    async function withAlpha() {
      seed("a", "Alpha", 2);
      const view = renderHook(() => useExportWizard());
      await waitFor(() => expect(view.result.current.loading).toBe(false));
      await act(async () => {
        await view.result.current.addRoms(["a"]);
      });
      return view;
    }

    it("is nothing until a file has been saved", async () => {
      const view = await withAlpha();

      expect(view.result.current.exported).toBeNull();
    });

    it("is the file's name and size, as it was saved", async () => {
      const view = await withAlpha();

      await act(async () => {
        await view.result.current.executeExport();
      });

      // Two 8x8 characters, a byte a row.
      expect(view.result.current.exported).toEqual({ filename: "alpha.bin", size: 16 });
    });

    it("is no longer said of the wizard once its options or its ROMs are others", async () => {
      const view = await withAlpha();
      await act(async () => {
        await view.result.current.executeExport();
      });

      act(() => view.result.current.setExportFormat("json"));
      expect(view.result.current.exported).toBeNull();

      act(() => view.result.current.setExportFormat("binary"));
      await act(async () => {
        await view.result.current.executeExport();
      });
      expect(view.result.current.exported).toEqual({ filename: "alpha.bin", size: 16 });
      act(() => view.result.current.removeRom("a"));
      expect(view.result.current.exported).toBeNull();
    });

    it("is nothing when the file could not be built", async () => {
      const view = await withAlpha();
      // Two ROMs in slots too small for them: the builder refuses.
      seed("b", "Beta", 4);
      await act(async () => {
        await view.result.current.addRoms(["b"]);
      });
      act(() => view.result.current.updateBinaryOptions({ layoutOptions: { mode: "slot", slotSize: 8, addressingDirection: "lsb", invertAddressBits: false, fillerByte: 0 } }));

      await act(async () => {
        await view.result.current.executeExport();
      });

      expect(view.result.current.exported).toBeNull();
    });

    it("can be said by another that saved the wizard's file: the agent's download", async () => {
      const view = await withAlpha();

      act(() => view.result.current.noteExported({ filename: "alpha.bin", size: 16 }));

      expect(view.result.current.exported).toEqual({ filename: "alpha.bin", size: 16 });
    });
  });
});

describe("copying source to the clipboard", () => {
  const writeText = jest.fn();

  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
  });

  it("copies the generated C header", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");

    let copied = false;
    await act(async () => {
      copied = await result.current.copyToClipboard();
    });

    expect(copied).toBe(true);
    expect(writeText.mock.calls[0][0]).toContain("const unsigned char");
    expect(toasts).toContainEqual({ kind: "success", message: "Copied to clipboard" });
  });

  it("copies assembly when that is the language", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");
    act(() => result.current.updateSourceCodeOptions({ language: "assembly" }));

    await act(async () => {
      await result.current.copyToClipboard();
    });

    expect(writeText.mock.calls[0][0]).not.toContain("const unsigned char");
  });

  it("declines for a format that is not text", async () => {
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "binary");

    let copied = true;
    await act(async () => {
      copied = await result.current.copyToClipboard();
    });

    expect(copied).toBe(false);
    expect(writeText).not.toHaveBeenCalled();
  });

  it("reports a clipboard the browser refused, with the reason", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");

    let copied = true;
    await act(async () => {
      copied = await result.current.copyToClipboard();
    });

    expect(copied).toBe(false);
    expect(toasts).toContainEqual({ kind: "error", message: "The browser refused access to the clipboard." });
    expect(toasts).not.toContainEqual({ kind: "success", message: "Copied to clipboard" });
  });

  it("says why where the page has no clipboard at all", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
    seed("a", "Alpha", 2);
    const { result } = await ready(["a"], "source-code");

    let copied = true;
    await act(async () => {
      copied = await result.current.copyToClipboard();
    });
    Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });

    expect(copied).toBe(false);
    expect(toasts).toContainEqual({ kind: "error", message: "Clipboard access needs a secure context (https:// or localhost)." });
  });

  it("declines when the selection loaded nothing", async () => {
    const { result } = await mount();
    act(() => result.current.setExportFormat("source-code"));

    let copied = true;
    await act(async () => {
      copied = await result.current.copyToClipboard();
    });

    expect(copied).toBe(false);
    expect(toasts).toContainEqual({ kind: "error", message: "No ROMs loaded" });
  });
});

describe("URL synchronisation", () => {
  it("writes the selection into the address bar after the debounce", async () => {
    // The debounce is driven, not waited on. Sleeping past 300 ms of wall clock
    // passes alone and fails in a full run - the suite mounts enough hooks that
    // the timer and the poller stop lining up - and a test that depends on
    // which of two real timers wins is not testing the debounce.
    jest.useFakeTimers();
    try {
      seed("a", "Alpha");
      const view = renderHook(() => useExportWizard());
      await act(async () => {
        jest.advanceTimersByTime(50);
      });
      await act(async () => {
        await view.result.current.addRoms(["a"]);
      });
      act(() => view.result.current.setExportFormat("json"));

      // Nothing yet: the whole point is that a rapid burst of changes writes
      // one entry rather than one per keystroke.
      expect(window.location.search).toBe("");

      await act(async () => {
        jest.advanceTimersByTime(300);
      });

      expect(window.location.search).toContain("ids=a");
      expect(window.location.search).toContain("format=json");
    } finally {
      jest.useRealTimers();
    }
  });

  it("re-reads the state when the browser goes back", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const { result } = await ready(["a"]);

    window.history.replaceState(null, "", "/tools/character-rom-editor/export?ids=b&step=2");
    await act(async () => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    await waitFor(() => expect(result.current.roms.map((rom) => rom.id)).toEqual(["b"]));
    expect(result.current.currentStep).toBe(2);
  });

  it("re-reads the state on demand", async () => {
    seed("a", "Alpha");
    seed("b", "Beta");
    const view = await ready(["a"]);
    const { result } = view;

    // `useSearchParams` is read at render time, so the hook's callback closes
    // over the params it was rendered with - the same as in the app, where a
    // navigation re-renders before anything calls `refreshFromUrl`.
    searchParams = new URLSearchParams("ids=b&format=png&step=3&fn=other.png&source=binary-rom-editor");
    view.rerender();
    await act(async () => {
      await result.current.refreshFromUrl();
    });

    expect(result.current.roms.map((rom) => rom.id)).toEqual(["b"]);
    expect(result.current.exportFormat).toBe("png");
    expect(result.current.currentStep).toBe(3);
    expect(result.current.filename).toBe("other.png");
    expect(result.current.source).toBe("binary-rom-editor");
  });

  it("stops listening for navigation once unmounted", async () => {
    seed("a", "Alpha");
    const view = await ready(["a"]);
    const remove = jest.spyOn(window, "removeEventListener");
    view.unmount();
    expect(remove).toHaveBeenCalledWith("popstate", expect.any(Function));
    remove.mockRestore();
  });
});
