/**
 * The binary layout modes - the part of `plans/rom-export.md` that decides how
 * several ROMs become one file.
 *
 * Seven modes, each with its own options panel, reached through one dropdown.
 * They are driven through the real page rather than rendered individually
 * because the mode, its panel and the bytes that come out are one decision:
 * picking "interleaved" has to swap the panel *and* change the file, and a
 * panel test alone would miss half of that.
 */
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: () => {},
    error: () => {},
    warning: () => {},
    info: () => {},
    showToast: () => {},
  }),
}));

let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/export",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

// The library's storage, not the library: the real hook reads what is stored.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { unzipSync } from "fflate";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import { MirroredOptions } from "../components/MirroredOptions";
import { SplitOptions } from "../components/SplitOptions";
import { Page } from "../Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { resetLibraryStorage, storeSet } from "@/tools/character-editor/lib/__tests__/libraryStorage";

function seed(id: string, name: string, characterCount = 4) {
  storeSet(createMockCharacterSet({ metadata: { id, name }, characterCount }));
}

/** Two ROMs: what the layouts that arrange several need. */
function seedTwo() {
  seed("a", "Alpha", 4);
  seed("b", "Beta", 4);
}

/** Render step 3 of a binary export over `ids`, ready to change the mode. */
async function openBinaryOptions(ids: string[]) {
  searchParams = new URLSearchParams(`ids=${ids.join(",")}&format=binary&step=3&fn=out.bin`);
  render(<Page />);
  await waitFor(() => expect(screen.queryByText("Loading ROMs...")).not.toBeInTheDocument());
  return userEvent.setup();
}

async function chooseMode(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name: "Layout mode" }));
  await user.click(screen.getByRole("option", { name: new RegExp(name, "i") }));
}

/** Step forward to the download, take the bytes, and step back to the options. */
async function downloadedBytes(user: ReturnType<typeof userEvent.setup>) {
  const before = downloads.length;
  await user.click(screen.getByRole("button", { name: /^next$/i }));
  await user.click(screen.getByRole("button", { name: /download/i }));
  await waitFor(() => expect(downloads.length).toBe(before + 1));
  await user.click(screen.getByRole("button", { name: /^back$/i }));
  return new Uint8Array(await downloads[downloads.length - 1].blob.arrayBuffer());
}

// Each test walks the wizard and re-renders the page; see the editor suites.
jest.setTimeout(30_000);

beforeEach(() => {
  installCanvas2D();
  resetLibraryStorage();
  downloads.length = 0;
  window.history.replaceState(null, "", "/tools/character-rom-editor/export");
});

afterEach(uninstallCanvas2D);

/*
 * Mirrored and Split take exactly one ROM, and the ROM Layout card showed
 * only for two or more: the two layouts were offered only where the list
 * marked them "Requires exactly 1 ROM".
 */
describe("the layout of one ROM", () => {
  it("is offered, packed to begin with, and with the layouts that take several marked as such", async () => {
    seed("a", "Alpha", 4);
    const user = await openBinaryOptions(["a"]);

    expect(screen.getByRole("heading", { name: "ROM Layout" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Layout mode" })).toHaveTextContent("Pack");
    await user.click(screen.getByRole("button", { name: "Layout mode" }));
    expect(screen.getByRole("option", { name: /Mirrored/ })).toBeEnabled();
    expect(screen.getByRole("option", { name: /Split/ })).toBeEnabled();
    expect(screen.getByRole("option", { name: /Interleaved/ })).toBeDisabled();
  });

  it("mirrors the ROM to twice its size, the second half the first again", async () => {
    seed("a", "Alpha", 4);
    const user = await openBinaryOptions(["a"]);
    const packed = await downloadedBytes(user);
    expect(packed).toHaveLength(32);

    await chooseMode(user, "Mirrored");
    const mirrored = await downloadedBytes(user);

    expect(mirrored).toHaveLength(64);
    expect([...mirrored.subarray(0, 32)]).toEqual([...packed]);
    expect([...mirrored.subarray(32)]).toEqual([...packed]);
  });

  it("saves a split ROM's sections as a zip of two files when asked for separate files", async () => {
    seed("a", "Alpha", 4);
    const user = await openBinaryOptions(["a"]);
    const packed = await downloadedBytes(user);
    await chooseMode(user, "Split");

    await user.click(screen.getByRole("switch", { name: /Download as separate files/ }));
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // Named for what it is before it is saved.
    expect(screen.getByText(/Will be saved as:/)).toHaveTextContent("Will be saved as: out.zip");
    await user.click(screen.getByRole("button", { name: /download/i }));
    await waitFor(() => expect(downloads).toHaveLength(2));
    const saved = downloads[1]!;
    expect(saved.name).toBe("out.zip");
    const entries = unzipSync(new Uint8Array(await saved.blob.arrayBuffer()));
    expect(Object.keys(entries)).toEqual(["out-high.bin", "out-low.bin"]);
    expect([...entries["out-high.bin"]!]).toEqual([...packed].filter((_, index) => index % 2 === 0));
  });
});

/*
 * The last step said what would be saved from the format alone: ".pdf" for a
 * reference sheet, which is saved as a PNG unless a PDF is asked for, and the
 * ROMs' bytes added up as the size of a file whose layout makes it larger.
 */
describe("the download step", () => {
  async function openDownload(query: string) {
    searchParams = new URLSearchParams(query);
    render(<Page />);
    await waitFor(() => expect(screen.queryByText("Loading ROMs...")).not.toBeInTheDocument());
  }

  /*
   * Where the preview should be was a placeholder: an eye, the file's name and
   * a line pointing at the side panel, which shows characters and not the file.
   */
  it("shows a binary's first bytes, and where each ROM lies in it", async () => {
    seedTwo();
    await openDownload("ids=a,b&format=binary&step=4&fn=out.bin");

    const dump = await screen.findByLabelText("First bytes of out.bin");
    expect(dump.textContent!.split("\n")).toHaveLength(4);
    expect(dump.textContent!.split("\n")[0]).toMatch(/^0000: ([0-9A-F]{2} ){15}[0-9A-F]{2}$/);
    expect(screen.getByText("All 64 bytes")).toBeInTheDocument();
    const map = screen.getByRole("table", { name: "Address map" });
    expect(within(map).getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent))).toEqual([
      ["Alpha", "0000 - 001F", "32 B"],
      ["Beta", "0020 - 003F", "32 B"],
    ]);
    expect(screen.queryByText("The Preview panel shows what the file holds.")).toBeNull();
  });

  it("lists the files of a split ROM saved as a zip, by the names they are saved under", async () => {
    seed("a", "Alpha", 4);
    const user = await openBinaryOptions(["a"]);
    await chooseMode(user, "Split");
    await user.click(screen.getByRole("switch", { name: /Download as separate files/ }));
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    const files = await screen.findByRole("list", { name: "Files in out.zip" });
    expect(within(files).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["out-high.bin16 B", "out-low.bin16 B"]);
    expect(screen.queryByRole("table", { name: "Address map" })).toBeNull();
  });

  it("shows source code's lines, and JSON's, as the file has them", async () => {
    seed("a", "Alpha", 4);
    await openDownload("ids=a&format=source-code&step=4&fn=alpha.h");

    const code = await screen.findByLabelText("First lines of alpha.h");
    expect(code.textContent).toContain("#ifndef");
    expect(screen.getByText(/^All \d+ lines$/)).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Address map" })).toBeNull();
  });

  it("shows a PNG as its picture, and lets the picture go when the step is left", async () => {
    const made: string[] = [];
    URL.createObjectURL = jest.fn(() => `blob:preview-${made.push("")}`);
    URL.revokeObjectURL = jest.fn();
    seed("a", "Alpha", 4);
    await openDownload("ids=a&format=png&step=4&fn=alpha.png");
    const user = userEvent.setup();

    expect(await screen.findByAltText("Preview of alpha.png")).toHaveAttribute("src", "blob:preview-1");
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /^back$/i }));

    expect(screen.queryByAltText("Preview of alpha.png")).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
  });

  it("names the file a default reference sheet is saved as, which is a PNG", async () => {
    seed("a", "Alpha", 4);
    await openDownload("ids=a&format=reference-sheet&step=4&fn=alpha.pdf");

    expect(screen.getByText(/Will be saved as:/)).toHaveTextContent("Will be saved as: alpha.png");
    expect(screen.queryByText(/future update/)).not.toBeInTheDocument();
  });

  it("names a zip for PNG sheets of two ROMs", async () => {
    seedTwo();
    await openDownload("ids=a,b&format=reference-sheet&step=4&fn=alpha-beta.pdf");

    expect(screen.getByText(/Will be saved as:/)).toHaveTextContent("Will be saved as: alpha-beta.zip");
  });

  it("gives a binary's size as its layout builds it, and downloads that many bytes", async () => {
    seed("a", "Alpha", 4);
    seed("b", "Beta", 3);
    const user = await openBinaryOptions(["a", "b"]);
    await chooseMode(user, "slot");
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    // ROMs of 32 and 24 bytes, each in a slot of 32; the size shown was 56 B whatever the slots came to.
    const built = await (async () => {
      await user.click(screen.getByRole("button", { name: /download/i }));
      await waitFor(() => expect(downloads.length).toBe(1));
      return new Uint8Array(await downloads[0]!.blob.arrayBuffer()).length;
    })();
    expect(built).toBe(64);
    const shown = screen.getAllByText("File Size:")[0]!.parentElement!;
    expect(shown).toHaveTextContent(new RegExp(`File Size:\\s*${built} B`));
  });

  it("calls the size of a PNG's ROMs what it is, and not the file's", async () => {
    seed("a", "Alpha", 4);
    await openDownload("ids=a&format=png&step=4&fn=alpha.png");

    expect(screen.getAllByText("ROM Data Size:").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Estimated Size/)).not.toBeInTheDocument();
  });
});

describe("the mode dropdown", () => {
  it("starts on Pack", async () => {
    seedTwo();
    await openBinaryOptions(["a", "b"]);
    expect(screen.getByRole("button", { name: "Layout mode" })).toHaveTextContent("Pack");
  });

  it("opens and closes", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    const trigger = screen.getByRole("button", { name: "Layout mode" });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("lists all seven modes", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    await user.click(screen.getByRole("button", { name: "Layout mode" }));
    expect(screen.getAllByRole("option")).toHaveLength(7);
  });

  it("marks the current mode as selected", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    await user.click(screen.getByRole("button", { name: "Layout mode" }));
    expect(screen.getByRole("option", { name: /Pack/i })).toHaveAttribute("aria-selected", "true");
  });
});

describe("which modes a selection allows", () => {
  // The card was absent for one ROM, on the reasoning that one ROM has no arrangement to
  // choose. It has: Mirrored and Split take exactly one, and could be reached from nowhere.
  it("shows the layout section for a single ROM, with the modes one ROM allows", async () => {
    seed("a", "Alpha");
    const user = await openBinaryOptions(["a"]);

    await user.click(screen.getByRole("button", { name: "Layout mode" }));

    expect(screen.getByRole("option", { name: /Mirrored/i })).not.toHaveTextContent("Requires");
    expect(screen.getByRole("option", { name: /Interleaved/i })).toHaveTextContent("Requires 2+ ROMs");
  });

  it("enables interleaving once there are two ROMs", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    await user.click(screen.getByRole("button", { name: "Layout mode" }));

    expect(screen.getByRole("option", { name: /Interleaved/i })).toHaveAttribute(
      "aria-disabled",
      "false",
    );
  });

  it.each(["Mirrored", "Split"])("offers %s but never lets it be chosen", async (name) => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    await user.click(screen.getByRole("button", { name: "Layout mode" }));

    // Mirrored and Split take exactly one ROM, and the dropdown that offers
    // them only renders for two or more - so they are listed in every state
    // where they cannot be picked, and unreachable in the one state where they
    // would work. Pinned as the current behaviour, not fixed here; their
    // panels are covered directly below.
    expect(screen.getByRole("option", { name: new RegExp(name, "i") })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("refuses to switch to a mode the selection does not allow", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    await chooseMode(user, "Mirrored");

    expect(screen.getByRole("button", { name: "Layout mode" })).toHaveTextContent("Pack");
  });
});

describe("each mode's options panel", () => {
  it.each([
    ["Slot", "Slot Size"],
    ["Page-Aligned", "Page Size"],
    ["Banked", "Bank Size"],
  ])("switching to %s shows its own controls", async (mode, marker) => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);

    await chooseMode(user, mode);

    expect(screen.getByRole("button", { name: "Layout mode" })).toHaveTextContent(mode);
    await waitFor(() => expect(screen.getAllByText(marker).length).toBeGreaterThan(0));
  });

  it("switching to Interleaved shows its pattern control", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);

    await chooseMode(user, "Interleaved");

    await waitFor(() => expect(screen.getAllByText("Pattern").length).toBeGreaterThan(0));
  });

  it("shows Pack's own size summary", async () => {
    seedTwo();
    await openBinaryOptions(["a", "b"]);
    expect(screen.getAllByText("Raw Size").length).toBeGreaterThan(0);
  });

  it("drops the previous mode's controls when switching away", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);
    await chooseMode(user, "Slot");
    await waitFor(() => expect(screen.getAllByText("Slot Size").length).toBeGreaterThan(0));

    await chooseMode(user, "Banked");

    // Options are reset per mode rather than merged, so a stale control would
    // be showing a value that no longer applies to anything.
    await waitFor(() => expect(screen.queryByText("Slot Size")).not.toBeInTheDocument());
  });
});

describe("the mode reaches the exported bytes", () => {
  it("packs two ROMs end to end", async () => {
    seedTwo();
    const user = await openBinaryOptions(["a", "b"]);

    expect(await downloadedBytes(user)).toHaveLength(2 * 4 * 8);
  });

  it("pads each ROM up to its slot", async () => {
    // Four characters and three: 32 bytes and 24. Slots start at the smallest size the
    // larger ROM fits, so equal ROMs would fill theirs and show no padding.
    seed("a", "Alpha", 4);
    seed("b", "Beta", 3);
    const user = await openBinaryOptions(["a", "b"]);
    const packed = await downloadedBytes(user);
    expect(packed).toHaveLength(32 + 24);

    await chooseMode(user, "Slot");
    const slotted = await downloadedBytes(user);

    // Two slots of 32 bytes: the mode is what changed the file, not the data.
    expect(slotted).toHaveLength(2 * 32);
  });

  it("starts slots at a size the largest ROM fits, so that choosing Slot does not block the wizard", async () => {
    // 512 characters are 4 KB. Slots used to start at 2 KB whatever the ROMs, which no 4 KB ROM fits.
    seed("a", "Alpha", 512);
    seed("b", "Beta", 512);
    const user = await openBinaryOptions(["a", "b"]);

    await chooseMode(user, "Slot");

    expect(await downloadedBytes(user)).toHaveLength(2 * 4096);
  });

  it("interleaves the two ROMs without changing the total", async () => {
    // Distinguishable data: the stock mock glyphs are identical between the two
    // sets, so an interleave of them is byte-for-byte the same as a pack and
    // the assertion would pass on any implementation at all.
    const glyphs = (on: boolean) =>
      Array.from({ length: 4 }, () => ({
        pixels: Array.from({ length: 8 }, () => Array.from({ length: 8 }, () => on)),
      }));
    storeSet(createMockCharacterSet({ metadata: { id: "a", name: "Alpha" }, characters: glyphs(false) }));
    storeSet(createMockCharacterSet({ metadata: { id: "b", name: "Beta" }, characters: glyphs(true) }));
    const user = await openBinaryOptions(["a", "b"]);
    const packed = await downloadedBytes(user);

    await chooseMode(user, "Interleaved");
    const interleaved = await downloadedBytes(user);

    // Same bytes, different order - interleaving rearranges rather than pads.
    expect(interleaved).toHaveLength(packed.length);
    expect([...interleaved]).not.toEqual([...packed]);
  });
});

describe("the two panels the dropdown cannot reach", () => {
  // Mirrored and Split are excluded by the multi-ROM gate above, so they are
  // rendered directly here. Without this their code would be untested purely
  // because a UI gate keeps it unreachable.
  const rom: RomEntry = {
    id: "a",
    characterSetId: "a",
    name: "Alpha",
    characters: [],
    config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
    size: 2048,
    color: "hsl(0, 70%, 60%)",
  };

  it("mirrors a ROM up to a target size", async () => {
    const onOptionsChange = jest.fn();
    const options = getDefaultLayoutOptions("mirrored", rom.size);
    if (options.mode !== "mirrored") throw new Error("expected mirrored defaults");

    render(<MirroredOptions options={options} onOptionsChange={onOptionsChange} roms={[rom]} />);

    expect(screen.getAllByText("ROM Size").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Mirrors").length).toBeGreaterThan(0);
  });

  // The panel spoke of a "partial mirror" and offered a filler byte for it; the file held neither a copy cut short by design nor the filler.
  it("says what a target that is not a whole number of mirrors is filled with", async () => {
    render(<MirroredOptions options={{ mode: "mirrored", targetSize: 5120, fillerByte: 0x00 }} onOptionsChange={jest.fn()} roms={[rom]} />);

    expect(screen.getByText("2 + filler")).toBeInTheDocument();
    expect(screen.getByText("Filler").nextElementSibling).toHaveTextContent("1 KB");
    expect(screen.getByRole("button", { name: "Filler byte" })).toBeInTheDocument();
    expect(screen.queryByText(/Partial Mirror/)).toBeNull();
  });

  it("splits a ROM into high and low sections", async () => {
    const onOptionsChange = jest.fn();
    const options = getDefaultLayoutOptions("split", rom.size);
    if (options.mode !== "split") throw new Error("expected split defaults");

    render(<SplitOptions options={options} onOptionsChange={onOptionsChange} roms={[rom]} />);

    expect(screen.getAllByText("Input Words").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Output Sections").length).toBeGreaterThan(0);
  });
});
