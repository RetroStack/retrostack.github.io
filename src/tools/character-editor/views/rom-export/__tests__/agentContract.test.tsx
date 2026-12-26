/**
 * ROM Export's agent tools, run against the real wizard page. The library is
 * stood in for, as in the page's own test; the files are what the wizard's
 * Download would save.
 */
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const toasts: string[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: (message: string) => toasts.push(message),
    error: (message: string) => toasts.push(`error: ${message}`),
    warning: (message: string) => toasts.push(`warning: ${message}`),
    info: (message: string) => toasts.push(`info: ${message}`),
  }),
}));

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/rom-export"));

// The library's storage, not the library: the real hook reads what is stored.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { act, fireEvent, screen, within } from "@testing-library/react";
import type { AgentResult } from "@/core/agent/lib/registry";
import { resultOf, runAgentContracts, type AgentContractContext } from "@/core/agent/testing/runAgentContracts";
import { unzipSync } from "fflate";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ROM_EXPORT_SPECS } from "@/tools/character-editor/lib/agent/romexport/specs";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { Page } from "@/tools/character-editor/views/rom-export/Page";
import { downloads, navigation } from "@/core/lib/__tests__/moduleMocks";
import { createMemoryFileSystem, setFileSystem } from "@/core/vfs/lib/instance";
import { resetLibraryStorage, storeSet } from "@/tools/character-editor/lib/__tests__/libraryStorage";

jest.setTimeout(30_000);

/** The three sets every case starts with. */
const withLibrary = () => {
  resetLibraryStorage();
  for (const [id, name, count, manufacturer] of [
    ["a", "Alpha", 4, "Acme"],
    ["b", "Beta", 2, "Bolt"],
    ["c", "Gamma", 3, "Acme"],
  ] as const) {
    storeSet(createMockCharacterSet({ metadata: { id, name, manufacturer }, characterCount: count }));
  }
};
/** Adds two sets of five-pixel characters, stored as the built-in ones are and the other way round. */
const withNarrow = () => {
  storeSet(createMockCharacterSet({ metadata: { id: "n", name: "Narrow" }, characterCount: 2, config: { width: 5, height: 7, padding: "left", bitDirection: "lsb" } }));
  storeSet(createMockCharacterSet({ metadata: { id: "o", name: "Other" }, characterCount: 2, config: { width: 5, height: 7, padding: "right", bitDirection: "msb" } }));
};
/** Adds a set that names its chip: the options step starts from that chip's byte layout, which is left padding and LSB first. */
const withTeletext = () => storeSet(createMockCharacterSet({ metadata: { id: "t", name: "Teletext", manufacturer: "Mullard", chip: "SAA5050" }, characterCount: 2 }));

/** A document of the Binary ROM Editor's, as that editor's "ROM Export" link names it: a file in Files, by its id. */
const KERNAL = [0xa9, 0x00, 0x8d, 0x20, 0xd0, 0x60];
const withBinaryDocument = async () => {
  const fs = await createMemoryFileSystem();
  await fs.writeFile("/Binary ROMs/kernal.rom", { encoding: "bytes", data: new Uint8Array(KERNAL) }, { createParents: true, typeId: "binary-rom", id: "bin-1" });
  setFileSystem(fs);
  navigation.searchParams = new URLSearchParams("ids=bin-1&source=binary-rom-editor");
};

beforeEach(async () => {
  installCanvas2D();
  navigation.searchParams = new URLSearchParams();
  setFileSystem(null);
  if (expect.getState().currentTestName?.includes("raw binary")) await withBinaryDocument();
  // The page lists the library as it mounts, so the set is there before a case that names a chip starts.
  withLibrary();
  if (expect.getState().currentTestName?.includes("chip's")) withTeletext();
  if (expect.getState().currentTestName?.includes("stored")) withNarrow();
  downloads.length = 0;
  toasts.length = 0;
  window.history.replaceState(null, "", "/tools/rom-export");
});

afterEach(uninstallCanvas2D);

/** Chooses ROMs for a case's arrangement, as an agent would first. */
const choosing =
  (...add: string[]) =>
  async ({ call }: AgentContractContext) => {
    expect(await call("romexport_set_roms", { add })).toMatchObject({ ok: true });
  };
const chosenNames = (outcome: AgentResult) => resultOf<{ chosen: { name: string }[] }>(outcome).chosen.map((rom) => rom.name);

runAgentContracts({
  surface: "/tools/rom-export",
  specs: ROM_EXPORT_SPECS,
  render: () => <Page />,
  snapshot: () => null,
  callTimeoutMs: 20_000,
  cases: {
    romexport_list_roms: [
      {
        name: "lists the library's sets that can be added, with their sizes, and none chosen yet",
        input: {},
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: {
              chosen: [],
              matched: 3,
              available: [
                { id: "a", name: "Alpha", characters: 4, size: 32 },
                { id: "b", name: "Beta", characters: 2, size: 16 },
                { id: "c", name: "Gamma", characters: 3, size: 24 },
              ],
            },
          }),
      },
      {
        name: "searches as Add ROMs does, leaving out sets already chosen",
        input: { search: "acme" },
        arrange: choosing("a"),
        assert: (outcome) => {
          expect(chosenNames(outcome)).toEqual(["Alpha"]);
          expect(resultOf<{ available: { name: string }[] }>(outcome).available.map((set) => set.name)).toEqual(["Gamma"]);
        },
      },
    ],
    romexport_set_roms: [
      {
        name: "adds sets by name, as Add ROMs does, and the page lists them",
        input: { add: ["Alpha", "b"] },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { totalSize: 48 } });
          expect(chosenNames(outcome)).toEqual(["Alpha", "Beta"]);
          expect(await screen.findByText("2 ROMs · 48 B")).toBeInTheDocument();
          expect(toasts).toContain("Added 2 ROMs");
        },
      },
      {
        name: "reorders and removes, as dragging and the remove button do",
        input: { order: ["Gamma", "Alpha"], remove: ["b"] },
        arrange: choosing("a", "b", "c"),
        assert: (outcome) => expect(chosenNames(outcome)).toEqual(["Gamma", "Alpha"]),
      },
      {
        name: "refuses a set the library does not have, changing nothing",
        input: { add: ["Delta"], remove: ["a"] },
        arrange: choosing("a"),
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "not-found" } });
          expect(chosenNames(await call("romexport_list_roms"))).toEqual(["Alpha"]);
        },
      },
      {
        name: "refuses an order that leaves a chosen ROM out",
        input: { order: ["a"] },
        arrange: choosing("a", "b"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input" } }),
      },
    ],
    romexport_set_options: [
      {
        name: "chooses a format from its defaults, with a filename to suit, then sets its options",
        input: { format: "source-code", sourceCode: { language: "assembly", labelName: "font", bytesPerLine: 4 } },
        arrange: choosing("a"),
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { format: "source-code", filename: "alpha.h", options: { language: "assembly", assemblyOptions: { labelName: "font", bytesPerLine: 4 } } },
          }),
      },
      {
        // A console or X11 font could be imported and not saved: the wizard had no format for either.
        name: "chooses the PSF font format, with its Unicode table and a filename to suit",
        input: { format: "psf", psf: { unicodeTable: true } },
        arrange: choosing("a"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { format: "psf", filename: "alpha.psf", options: { format: "psf", unicodeTable: true } } }),
      },
      {
        name: "names a BDF font",
        input: { format: "bdf", bdf: { fontName: "Mine" } },
        arrange: choosing("a"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { format: "bdf", filename: "alpha.bdf", options: { format: "bdf", fontName: "Mine" } } }),
      },
      {
        name: "refuses a font's options while the format is another",
        input: { psf: { unicodeTable: true } },
        arrange: choosing("a"),
        assert: (outcome) =>
          expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: "psf options are for the psf format, and the format is binary." } }),
      },
      {
        name: "lays several ROMs out in slots, as ROM Layout does",
        input: { layout: { mode: "slot", slotSize: 64 } },
        arrange: choosing("a", "b"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { options: { layoutOptions: { mode: "slot", slotSize: 64 } } } }),
      },
      {
        // Alpha is 32 bytes and Beta 16. Slots started at 2 KB whatever the ROMs were.
        name: "starts slots at the smallest size the largest ROM fits, as choosing Slot in ROM Layout does",
        input: { layout: { mode: "slot" } },
        arrange: choosing("a", "b"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { options: { layoutOptions: { mode: "slot", slotSize: 32 } } } }),
      },
      {
        // Alpha is 32 bytes: the target starts at the next power of two that holds it twice.
        name: "mirrors one ROM, as ROM Layout offers for one, and the file is twice its size",
        input: { layout: { mode: "mirrored" } },
        arrange: choosing("a"),
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { fileSize: 64, options: { layoutOptions: { mode: "mirrored", targetSize: 64 } } } });
          expect(await call("romexport_export_roms", {})).toMatchObject({ ok: true, result: { name: "alpha.bin", size: 64 } });
        },
      },
      {
        name: "splits one ROM into a zip of its sections when asked for separate files",
        input: { layout: { mode: "split", outputSeparateFiles: true } },
        arrange: choosing("a"),
        assert: async (outcome, { call }) => {
          // A zip's size is not the ROM's: no fileSize is claimed for it.
          expect(outcome).toMatchObject({ ok: true, result: { options: { layoutOptions: { mode: "split", wordSize: 16, outputSeparateFiles: true } } } });
          expect(resultOf<object>(outcome)).not.toHaveProperty("fileSize");
          const exported = await call("romexport_export_roms", {});
          expect(exported).toMatchObject({ ok: true, result: { name: "alpha.zip", downloaded: false } });
          // The zip's own bytes: its two entries are the halves of Alpha's 32.
          const zip = unzipSync(Uint8Array.from(atob(resultOf<{ base64: string }>(exported).base64), (char) => char.charCodeAt(0)));
          expect(Object.entries(zip).map(([name, bytes]) => [name, bytes.length])).toEqual([
            ["alpha-high.bin", 16],
            ["alpha-low.bin", 16],
          ]);
        },
      },
      {
        name: "refuses to mirror several ROMs, with the reason the mode list gives",
        input: { layout: { mode: "mirrored" } },
        arrange: choosing("a", "b"),
        assert: (outcome) => expect(outcome).toEqual({ ok: false, error: { code: "conflict", message: "The mirrored layout is not available: Requires exactly 1 ROM." } }),
      },
      {
        name: "goes back to packing when a second ROM is added to one that was mirrored, as the page does",
        input: { layout: { mode: "mirrored" } },
        arrange: choosing("a"),
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true });
          expect(await call("romexport_set_roms", { add: ["b"] })).toMatchObject({ ok: true });
          expect(await call("romexport_get_export", {})).toMatchObject({ ok: true, result: { options: { layoutOptions: { mode: "pack" } } } });
        },
      },
      {
        // Both were taken and then ignored: the file came out at 64 bytes, and no address showed anywhere.
        name: "pads a page-aligned image to its minimum size, and counts the map from its base address",
        input: { layout: { mode: "page-aligned", pageSize: 32, minimumTotalSize: 1024, baseAddress: 0xc000, fillerByte: 0xff } },
        arrange: choosing("a", "b"),
        assert: async (outcome, { call }) => {
          expect(outcome).toMatchObject({ ok: true, result: { fileSize: 1024 } });
          expect(resultOf<{ addressMap: { label: string; start: number; end: number }[] }>(outcome).addressMap.map((row) => [row.label, row.start, row.end])).toEqual([
            ["Alpha", 0xc000, 0xc01f],
            ["Beta", 0xc020, 0xc02f],
            ["Page Padding", 0xc030, 0xc03f],
            ["Padding", 0xc040, 0xc3ff],
          ]);
          expect(await call("romexport_export_roms", {})).toMatchObject({ ok: true, result: { size: 1024 } });
        },
      },
      {
        name: "refuses a field another layout has",
        input: { layout: { mode: "pack", bankSize: 1024 } },
        arrange: choosing("a", "b"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "invalid-input", message: expect.stringContaining("bankSize") } }),
      },
      {
        name: "refuses one format's options while another is chosen",
        input: { png: { scale: 2 } },
        arrange: choosing("a"),
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("binary") } }),
      },
    ],
    romexport_get_export: [
      {
        // The sheet draws octal and binary codes and the names of control characters, and an agent could ask for
        // them. The panel had switches for hex, decimal and printable ASCII, and none for these three.
        name: "reads the labels the sheet's panel switches on: octal, binary and the control characters' names",
        input: {},
        arrange: async (ctx) => {
          await choosing("a")(ctx);
          expect(await ctx.call("romexport_set_options", { format: "reference-sheet" })).toMatchObject({ ok: true, result: { options: { referenceSheetOptions: { showOctal: false, showBinary: false, showNonPrintableAscii: false } } } });
          expect(await ctx.call("romexport_set_view", { step: 3 })).toMatchObject({ ok: true });
          for (const name of ["Octal codes", "Binary codes", "ASCII non-printable (NUL, ESC)"]) {
            const toggle = await screen.findByRole("switch", { name });
            expect(toggle).toHaveAttribute("aria-checked", "false");
            act(() => void fireEvent.click(toggle));
          }
        },
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: true, result: { options: { referenceSheetOptions: { showOctal: true, showBinary: true, showNonPrintableAscii: true, showHex: true } } } }),
      },
      {
        // Both writers honour it and an agent could set it. The panel offered no way to.
        name: "reads the bytes per line the source panel's list sets, for the language that is chosen",
        input: {},
        arrange: async (ctx) => {
          const choose = async (count: string) => {
            act(() => void fireEvent.click(screen.getByRole("button", { name: /^Bytes per line/ })));
            act(() => void fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: count })));
          };
          await choosing("a")(ctx);
          expect(await ctx.call("romexport_set_options", { format: "source-code" })).toMatchObject({ ok: true });
          expect(await ctx.call("romexport_set_view", { step: 3 })).toMatchObject({ ok: true });
          await screen.findByRole("button", { name: /^Bytes per line/ });
          // In the order of their size, not of their spelling.
          act(() => void fireEvent.click(screen.getByRole("button", { name: /^Bytes per line/ })));
          expect(within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual(["4", "8", "16", "32"]);
          act(() => void fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "16" })));
          expect(await ctx.call("romexport_set_options", { sourceCode: { language: "assembly" } })).toMatchObject({ ok: true });
          await choose("32");
        },
        assert: (outcome) =>
          expect(outcome).toMatchObject({ ok: true, result: { options: { language: "assembly", cHeaderOptions: { bytesPerLine: 16 }, assemblyOptions: { bytesPerLine: 32 } } } }),
      },
      {
        name: "reads the step, the ROMs, the format with its options and the filename",
        input: {},
        arrange: choosing("a"),
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: { step: 1, stepName: "Select ROMs", roms: [{ id: "a", name: "Alpha", size: 32 }], format: "binary", options: { padding: "right" }, filename: "alpha.bin" },
          }),
      },
      {
        // totalSize is the ROMs' bytes added up; the file a layout builds of them is another size.
        name: "gives a binary's size as its layout builds it, beside the ROMs' own bytes",
        input: {},
        arrange: async (ctx) => {
          await choosing("a", "b")(ctx);
          expect(await ctx.call("romexport_set_options", { layout: { mode: "slot", slotSize: 64 } })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { totalSize: 48, fileSize: 128 } });
          // Where each ROM and each run of filler lies in that file: the last step's address map.
          expect(resultOf<{ addressMap: unknown }>(outcome).addressMap).toEqual([
            { label: "Alpha", start: 0, end: 31, size: 32, filler: false },
            { label: "Filler", start: 32, end: 63, size: 32, filler: true },
            { label: "Beta", start: 64, end: 79, size: 16, filler: false },
            { label: "Filler", start: 80, end: 127, size: 48, filler: true },
          ]);
        },
      },
      {
        name: "gives no file size for a format whose file is not the ROM",
        input: {},
        arrange: async (ctx) => {
          await choosing("a")(ctx);
          expect(await ctx.call("romexport_set_options", { format: "png" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { totalSize: 32, filename: "alpha.png" } });
          expect((outcome as { result: object }).result).not.toHaveProperty("fileSize");
          expect((outcome as { result: object }).result).not.toHaveProperty("addressMap");
        },
      },
      {
        // The export started padded on the right and top bit first whatever the set said.
        name: "starts from the byte layout the first ROM is stored with",
        input: {},
        arrange: choosing("n"),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { options: { padding: "left", bitDirection: "lsb" } } });
          expect((outcome as { result: object }).result).not.toHaveProperty("byteLayoutNote");
        },
      },
      {
        name: "says when the ROMs are stored differently from one another, as the options step does",
        input: {},
        arrange: choosing("n", "o"),
        assert: (outcome) =>
          expect(outcome).toMatchObject({
            ok: true,
            result: {
              options: { padding: "left", bitDirection: "lsb" },
              byteLayoutNote: "These ROMs are stored with different padding and bit order. The export writes all of them with the layout chosen here.",
            },
          }),
      },
    ],
    romexport_export_roms: [
      {
        // The verb was built for it and nothing could give the wizard one: an id was looked up among the character sets only.
        name: "exports a raw binary the Binary ROM Editor's link names as the bytes it holds, and leads back to that editor",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("romexport_list_roms", {})).toMatchObject({ ok: true, result: { chosen: [{ id: "bin-1", name: "kernal", characters: 0, size: 6, rawBinary: true }] } });
          // In the list as what it is: it has no characters to count.
          expect(await screen.findByText(/Raw binary · 6 B/)).toBeInTheDocument();
          expect(screen.getByRole("link", { name: /Back to Binary ROM Editor/ })).toHaveAttribute("href", "/tools/binary-rom-editor");
          // Through the options and on to the last step, which were drawn from a character set every time.
          expect(await call("romexport_set_view", { step: 4 })).toMatchObject({ ok: true, result: { step: 4 } });
          expect(await screen.findByText("Raw binary")).toBeInTheDocument();
          expect(await call("romexport_get_export", {})).toMatchObject({ ok: true, result: { format: "binary", filename: "kernal.bin", totalSize: 6, fileSize: 6 } });
        },
        assert: (outcome) => {
          const file = resultOf<{ name: string; size: number; base64: string }>(outcome);
          expect(file).toMatchObject({ name: "kernal.bin", size: 6 });
          expect([...atob(file.base64)].map((char) => char.charCodeAt(0))).toEqual(KERNAL);
        },
      },
      {
        name: "lays a raw binary out with a character set added beside it, and offers it only the binary format",
        input: {},
        arrange: async (ctx) => {
          await choosing("b")(ctx);
          expect(await ctx.call("romexport_set_view", { step: 2 })).toMatchObject({ ok: true });
          // Every other format is written from characters, and says so in place of what it makes.
          expect(screen.getByRole("button", { name: /Binary ROM/ })).toBeEnabled();
          for (const reason of ["JSON export requires character sets", "Source code export requires character sets", "PNG export requires character sets", "PSF fonts require character sets"]) {
            expect(screen.getByText(new RegExp(reason)).closest("button")).toBeDisabled();
          }
        },
        assert: (outcome) => {
          const file = resultOf<{ size: number; base64: string }>(outcome);
          // The kernal's six bytes first, as the link had it, then Beta's two characters of eight rows.
          expect(file.size).toBe(6 + 2 * 8);
          expect([...atob(file.base64)].slice(0, 6).map((char) => char.charCodeAt(0))).toEqual(KERNAL);
        },
      },
      {
        name: "refuses a raw binary in a format made from character sets, with the reason and the way out",
        input: {},
        arrange: async ({ call }) => {
          expect(await call("romexport_set_options", { format: "png" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: {
              code: "conflict",
              message: '"kernal" is a raw binary, and the PNG Image format is made from character sets: choose Binary ROM, or take it out of the export. Change the layout (romexport_set_options) or the ROMs first.',
            },
          });
          expect(downloads).toEqual([]);
        },
      },
      {
        // Alpha is 32 bytes. The file was built all the same: a RangeError, or one ROM over the other.
        name: "refuses a layout the ROMs do not fit, with the reason the options step shows",
        input: {},
        arrange: async (ctx) => {
          await choosing("a", "b")(ctx);
          expect(await ctx.call("romexport_set_options", { layout: { mode: "slot", slotSize: 16 } })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toEqual({
            ok: false,
            error: { code: "conflict", message: 'ROM "Alpha" (32 B) exceeds slot size (16 B). Change the layout (romexport_set_options) or the ROMs first.' },
          });
          expect(downloads).toEqual([]);
        },
      },
      {
        // Download left the last step as it was, with a toast and nothing else to say a file had been saved.
        name: "leaves the last step saying what Download saved, with the way on from there",
        input: {},
        arrange: async (ctx) => {
          await choosing("a", "b")(ctx);
          expect(await ctx.call("romexport_set_view", { step: 4 })).toMatchObject({ ok: true });
          expect(screen.queryByRole("status", { name: "Export saved" })).toBeNull();

          await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Download" })));

          const saved = await screen.findByRole("status", { name: "Export saved" });
          expect(saved).toHaveTextContent("Saved alpha-beta.bin (48 B)");
          expect(within(saved).getByRole("link", { name: "Back to Tools" })).toHaveAttribute("href", "/tools");
          expect(downloads.map((download) => download.name)).toEqual(["alpha-beta.bin"]);
          downloads.length = 0;

          // On to another format: the step that chooses one, and the notice is of a file this wizard no longer makes.
          act(() => void fireEvent.click(within(saved).getByRole("button", { name: "Export Another Format" })));
          expect(await ctx.call("romexport_get_export", {})).toMatchObject({ ok: true, result: { step: 2 } });
          expect(await ctx.call("romexport_set_options", { format: "json" })).toMatchObject({ ok: true });
          expect(await ctx.call("romexport_set_view", { step: 4 })).toMatchObject({ ok: true });
          expect(screen.queryByRole("status", { name: "Export saved" })).toBeNull();
          expect(await ctx.call("romexport_set_options", { format: "binary" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "alpha-beta.bin", size: 48, downloaded: false } }),
      },
      {
        // 32 bytes of header, then Alpha's four 8x8 glyphs.
        name: "returns a PSF font as the file Download would save",
        input: {},
        arrange: async (ctx) => {
          await choosing("a")(ctx);
          expect(await ctx.call("romexport_set_options", { format: "psf" })).toMatchObject({ ok: true });
        },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: true, result: { name: "alpha.psf", size: 64, downloaded: false } }),
      },
      {
        name: "returns a BDF font as text, named in the page's own field",
        input: {},
        arrange: async (ctx) => {
          await choosing("a")(ctx);
          // By the page: the Font Formats group's card, then the options step's field.
          expect(await ctx.call("romexport_set_view", { step: 2 })).toMatchObject({ ok: true });
          const fonts = screen.getByRole("heading", { name: "Font Formats" }).parentElement!;
          expect(within(fonts).getAllByRole("button").map((card) => within(card).getByRole("heading").textContent)).toEqual(["PSF Font", "BDF Font"]);
          act(() => void fireEvent.click(within(fonts).getByRole("button", { name: /BDF Font/ })));
          expect(await ctx.call("romexport_set_view", { step: 3 })).toMatchObject({ ok: true });
          const name = await screen.findByLabelText("Font Name");
          expect(name).toHaveAttribute("placeholder", "Alpha");
          act(() => void fireEvent.change(name, { target: { value: "Console 8x8" } }));
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "alpha.bdf" } });
          expect(resultOf<{ text: string }>(outcome).text.split("\n").slice(0, 4)).toEqual(["STARTFONT 2.1", "FONT Console 8x8", "SIZE 8 75 75", "FONTBOUNDINGBOX 8 8 0 0"]);
        },
      },
      {
        name: "says on the last step what an agent's download saved, as Download does",
        input: { download: true },
        arrange: async (ctx) => {
          await choosing("a")(ctx);
          expect(await ctx.call("romexport_set_view", { step: 4 })).toMatchObject({ ok: true });
        },
        assert: async (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "alpha.bin", downloaded: true } });
          expect(await screen.findByRole("status", { name: "Export saved" })).toHaveTextContent("Saved alpha.bin (32 B)");
        },
      },
      {
        name: "returns the binary the Download would save",
        input: {},
        arrange: choosing("a", "b"),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "alpha-beta.bin", size: 48, downloaded: false } });
          expect(downloads).toEqual([]);
        },
      },
      {
        name: "returns source code as the text Copy copies",
        input: {},
        arrange: async (ctx) => {
          await choosing("a")(ctx);
          await ctx.call("romexport_set_options", { format: "source-code" });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "alpha.h", downloaded: false } });
          expect(resultOf<{ text: string }>(outcome).text).toContain("#ifndef");
        },
      },
      {
        name: "saves the file when asked, with Download's toast",
        input: { download: true },
        arrange: choosing("a"),
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: true, result: { name: "alpha.bin", downloaded: true } });
          expect(downloads.map((download) => download.name)).toEqual(["alpha.bin"]);
          expect(toasts).toContain("Exported 1 ROM");
        },
      },
      {
        name: "refuses before any ROM is chosen",
        input: {},
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict" } }),
      },
    ],
    romexport_set_view: [
      {
        // The step is unmounted for the export step and mounted again on the way back,
        // and each mounting applied the chip's layout over whatever had been chosen.
        name: "comes back to the options with the byte layout that was chosen there, not the chip's again",
        input: { step: 3 },
        arrange: async (ctx) => {
          await choosing("t")(ctx);
          expect(await ctx.call("romexport_set_view", { step: 3 })).toMatchObject({ ok: true });
          expect(await ctx.call("romexport_get_export", {})).toMatchObject({ ok: true, result: { options: { padding: "left", bitDirection: "lsb" } } });
          expect(await ctx.call("romexport_set_options", { binary: { padding: "right", bitDirection: "msb" } })).toMatchObject({ ok: true });
          expect(await ctx.call("romexport_set_view", { step: 4 })).toMatchObject({ ok: true });
        },
        assert: async (outcome, ctx) => {
          expect(outcome).toMatchObject({ ok: true, result: { step: 3 } });
          expect(await ctx.call("romexport_get_export", {})).toMatchObject({ ok: true, result: { options: { padding: "right", bitDirection: "msb" } } });
        },
      },
      {
        name: "starts a format chosen afresh from the chip's byte layout once more",
        input: { step: 3 },
        arrange: async (ctx) => {
          await choosing("t")(ctx);
          expect(await ctx.call("romexport_set_view", { step: 3 })).toMatchObject({ ok: true });
          expect(await ctx.call("romexport_set_options", { binary: { padding: "right" } })).toMatchObject({ ok: true });
          // Another format, and back: the options are that format's defaults again, and the chip's layout with them.
          expect(await ctx.call("romexport_set_options", { format: "json" })).toMatchObject({ ok: true });
          expect(await ctx.call("romexport_set_options", { format: "binary" })).toMatchObject({ ok: true });
        },
        assert: async (_outcome, ctx) => {
          expect(await ctx.call("romexport_get_export", {})).toMatchObject({ ok: true, result: { options: { padding: "left", bitDirection: "lsb" } } });
        },
      },
      {
        name: "stays on the options while the layout cannot be built, as Next is disabled there",
        input: { step: 4 },
        arrange: async (ctx) => {
          await choosing("a", "b")(ctx);
          expect(await ctx.call("romexport_set_options", { layout: { mode: "slot", slotSize: 16 } })).toMatchObject({ ok: true });
        },
        assert: (outcome) => {
          expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("cannot be built") } });
          expect(screen.queryByRole("button", { name: /Download/ })).not.toBeInTheDocument();
        },
      },
      {
        name: "walks forward to the export step, as Next does",
        input: { step: 4 },
        arrange: choosing("a"),
        assert: (outcome) => {
          expect(outcome).toEqual({ ok: true, result: { step: 4, stepName: "Export" } });
          expect(screen.getByRole("button", { name: /Download/ })).toBeInTheDocument();
        },
      },
      {
        name: "refuses to leave step 1 with no ROM, as Next is disabled",
        input: { step: 2 },
        assert: (outcome) => expect(outcome).toMatchObject({ ok: false, error: { code: "conflict", message: expect.stringContaining("romexport_set_roms") } }),
      },
    ],
  },
});
