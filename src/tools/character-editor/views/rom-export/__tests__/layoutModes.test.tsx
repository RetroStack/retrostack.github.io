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
const downloads: { blob: Blob; filename: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, filename: string) => {
    downloads.push({ blob, filename });
  },
}));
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

const getById = jest.fn();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({
    getById,
    loading: false,
    error: null,
    characterSets: [...sets.values()],
  }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import type { RomEntry } from "@/tools/character-editor/lib/exports/multi";
import { MirroredOptions } from "../components/MirroredOptions";
import { SplitOptions } from "../components/SplitOptions";
import { Page } from "../Page";

const sets = new Map<string, CharacterSet>();

function seed(id: string, name: string, characterCount = 4) {
  sets.set(id, createMockCharacterSet({ metadata: { id, name }, characterCount }));
}

/** The layout section only renders for two or more ROMs. */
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
  sets.clear();
  downloads.length = 0;
  window.history.replaceState(null, "", "/tools/character-rom-editor/export");
  getById.mockReset();
  getById.mockImplementation(async (id: string) => sets.get(id) ?? null);
});

afterEach(uninstallCanvas2D);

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
  it("hides the layout section entirely for a single ROM", async () => {
    seed("a", "Alpha");
    await openBinaryOptions(["a"]);

    // There is no arrangement to choose with one ROM, so the whole ROM Layout
    // card is absent - not merely a disabled dropdown.
    expect(screen.queryByRole("button", { name: "Layout mode" })).not.toBeInTheDocument();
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
    sets.set("a", createMockCharacterSet({ metadata: { id: "a", name: "Alpha" }, characters: glyphs(false) }));
    sets.set("b", createMockCharacterSet({ metadata: { id: "b", name: "Beta" }, characters: glyphs(true) }));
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

  it("splits a ROM into high and low sections", async () => {
    const onOptionsChange = jest.fn();
    const options = getDefaultLayoutOptions("split", rom.size);
    if (options.mode !== "split") throw new Error("expected split defaults");

    render(<SplitOptions options={options} onOptionsChange={onOptionsChange} roms={[rom]} />);

    expect(screen.getAllByText("Input Words").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Output Sections").length).toBeGreaterThan(0);
  });
});
