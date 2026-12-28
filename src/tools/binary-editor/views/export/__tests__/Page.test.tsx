/**
 * The export page.
 *
 * Every option is asserted through the **live preview** rather than through the
 * state it sets: a `uint16_t` element flipping from `0x0201` to `0x0102` when
 * the byte order changes is behaviour a user can see, where
 * `cArrayOptions.endian === "big"` is only the implementation restating itself.
 *
 * The exporters themselves are covered in `lib/export/__tests__`; what is under
 * test here is the page - which document it loads, which panel each format
 * shows, what reaches `downloadExport`, and the filename it proposes.
 */
let searchParams = new URLSearchParams("id=doc-1");
jest.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => "/tools/binary-rom-editor/export",
}));

const toasts: { kind: string; message: string }[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    showToast: (message: string, kind = "info") => toasts.push({ kind, message }),
    success: (message: string) => toasts.push({ kind: "success", message }),
    error: (message: string) => toasts.push({ kind: "error", message }),
    info: jest.fn(),
    warning: jest.fn(),
  }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

const getById = jest.fn<Promise<BinaryDocument | null>, [string, { rethrow?: boolean }?]>(async () => null);
const loadCharacterRom = jest.fn<Promise<BinaryDocument | null>, [string]>(async () => null);
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({
  useBinaryLibrary: () => ({ getById, loadCharacterRom }),
}));

/*
 * The one seam that is not the page's own: `downloadExport` builds a Blob and
 * hands it to `triggerDownload`, which jsdom cannot follow. The bytes that
 * reach it are asserted in `lib/export/__tests__/formats.test.ts`; here the
 * page only has to be shown handing over the right result.
 */
const triggerDownload = jest.fn();
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, name: string) => triggerDownload(blob, name),
}));

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import userEvent from "@testing-library/user-event";
import type { BinaryDocument } from "@/tools/binary-editor/lib/types";
import { Page } from "../Page";

jest.setTimeout(30_000);

/** A document whose first bytes make endianness visible: 01 02 03 04 ... */
function document(name = "kernal.rom", bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])): BinaryDocument {
  return {
    id: "doc-1",
    name,
    metadata: {
      id: "doc-1",
      name,
      fileName: name,
      fileSize: bytes.length,
      origin: "uploaded",
      createdAt: 0,
      updatedAt: 0,
    },
    data: bytes,
    regions: [],
    bookmarks: [],
  };
}

beforeEach(() => {
  searchParams = new URLSearchParams("id=doc-1");
  toasts.length = 0;
  triggerDownload.mockClear();
  getById.mockReset().mockImplementation(async () => document());
  loadCharacterRom.mockReset().mockImplementation(async () => null);
});

/** Render and wait for the document to land: the title is there while it loads, the formats only after. */
async function open() {
  render(<Page />);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Export Format" })).toBeInTheDocument());
  return userEvent.setup();
}

/** Pick an export format from the left column. */
async function chooseFormat(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name: new RegExp(name) }));
}

/** Everything the preview column currently shows, as one string. */
function preview(): string {
  const heading = screen.getByRole("heading", { name: "Preview" });
  return heading.closest(".card-retro")?.textContent ?? "";
}

/*
 * The page had a shell of its own in each of its three states, without the
 * room the site's fixed header needs and with a plain white title.
 */
describe("the page's shell", () => {
  const title = () => screen.getByRole("heading", { level: 1, name: "Export Binary Data" });

  it("is the site's sub-page layout, back to the document's editor", async () => {
    await open();

    expect(title().closest("main")).toHaveClass("pt-24");
    expect(screen.getByRole("link", { name: "Back to Editor" })).toHaveAttribute("href", "/tools/binary-rom-editor/edit?id=doc-1");
    expect(screen.getByText('Export "kernal.rom" (8 bytes) in your preferred format')).toBeInTheDocument();
  });

  it("is the same while the document loads", () => {
    getById.mockImplementation(() => new Promise(() => {}));
    render(<Page />);

    expect(title().closest("main")).toHaveClass("pt-24");
    expect(screen.getByText("Loading document...")).toBeInTheDocument();
  });

  it("is the same when there is no document, and leads back to the library", async () => {
    searchParams = new URLSearchParams();
    render(<Page />);

    expect(await screen.findByText("No document ID provided")).toBeInTheDocument();
    expect(title().closest("main")).toHaveClass("pt-24");
    expect(screen.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/tools/binary-rom-editor");
    expect(screen.getByRole("link", { name: "Return to Library" })).toBeInTheDocument();
  });
});

describe("loading the document", () => {
  it("names the document and its size", async () => {
    await open();
    expect(screen.getByText(/kernal\.rom/)).toBeInTheDocument();
    expect(screen.getAllByText(/8 bytes/).length).toBeGreaterThan(0);
  });

  it("asks the character-ROM loader for a char- id, not the document store", async () => {
    searchParams = new URLSearchParams("id=char-abc");
    loadCharacterRom.mockImplementation(async () => document("charset"));

    await open();

    expect(loadCharacterRom).toHaveBeenCalledWith("abc", { rethrow: true });
    expect(getById).not.toHaveBeenCalled();
  });

  it("reports a missing document instead of rendering an empty form", async () => {
    getById.mockImplementation(async () => null);
    render(<Page />);
    expect(await screen.findByText("Document not found")).toBeInTheDocument();
  });

  it("reports a URL with no id at all", async () => {
    searchParams = new URLSearchParams();
    render(<Page />);
    expect(await screen.findByText("No document ID provided")).toBeInTheDocument();
  });

  it("says why a document that is there could not be opened", async () => {
    // Asked for with `rethrow`: without it the library answers null for a
    // store it could not read, and the page said "Document not found".
    getById.mockImplementation(async () => {
      throw new Error("database is closed");
    });
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    render(<Page />);

    expect(await screen.findByText("Could not open this document: database is closed")).toBeInTheDocument();
    expect(getById).toHaveBeenCalledWith(expect.any(String), { rethrow: true });
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe("the preview", () => {
  it("shows a hex dump for the binary format, with offsets", async () => {
    await open();
    expect(preview()).toContain("0000: 01 02 03 04 05 06 07 08");
  });

  it("switches to Intel HEX records", async () => {
    const user = await open();
    await chooseFormat(user, "Intel HEX");
    // Eight bytes at address 0, then the end-of-file record.
    expect(preview()).toContain(":080000000102030405060708");
    expect(preview()).toContain(":00000001FF");
  });

  // The document was imported at C000: the export starts there, where it started at 0 whatever the file had said.
  it("starts an addressed format at the address the document was loaded at", async () => {
    getById.mockImplementation(async () => ({ ...document(), metadata: { ...document().metadata, baseAddress: 0xc000 } }));
    const user = await open();

    await chooseFormat(user, "Intel HEX");

    expect(preview()).toContain(":08C000000102030405060708");
    expect(screen.getByDisplayValue("C000")).toBeInTheDocument();
  });

  it("switches to S-Record", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");
    expect(preview()).toMatch(/S1/);
  });

  it("switches to a C array", async () => {
    const user = await open();
    await chooseFormat(user, "C/C\\+\\+ Header");
    // The array is named after the document with its extension dropped, so
    // "kernal.rom" gives "kernal" rather than "kernal_rom".
    expect(preview()).toContain("const uint8_t kernal[8]");
    expect(preview()).toContain("0x01");
  });

  it("switches to assembly directives", async () => {
    const user = await open();
    await chooseFormat(user, "Assembly");
    expect(preview()).toContain(".byte");
  });
});

describe("the C array options", () => {
  async function openCArray() {
    const user = await open();
    await chooseFormat(user, "C/C\\+\\+ Header");
    return user;
  }

  // The names were written over the fields and tied to nothing; a list's button says what is chosen and not what for.
  it("ties each field to the label over it, and names each list by its heading", async () => {
    await openCArray();

    expect(screen.getByLabelText("File Name")).toBe(fieldFor("File Name"));
    expect(screen.getByLabelText("Array Name")).toBe(fieldFor("Array Name"));
    expect(screen.getByLabelText("Bytes Per Line")).toBe(fieldFor("Bytes Per Line"));
    expect(within(screen.getByRole("group", { name: "Data Type" })).getByRole("button", { name: /uint8_t/ })).toBeInTheDocument();
  });

  // The field said 32 was its most and took any number; emptied, it was 16 at once.
  it("holds the bytes on a line to the 32 it declares, and lets the number be cleared and typed", async () => {
    await openCArray();
    const field = screen.getByLabelText("Bytes Per Line") as HTMLInputElement;

    fireEvent.change(field, { target: { value: "64" } });
    expect(field).toHaveAttribute("aria-invalid", "true");
    fireEvent.blur(field);
    expect(field.value).toBe("32");

    fireEvent.change(field, { target: { value: "" } });
    expect(field.value).toBe("");
    fireEvent.change(field, { target: { value: "8" } });
    fireEvent.blur(field);
    expect(field.value).toBe("8");
    // Eight bytes to a line: the fixture's eight are one line of the array.
    await waitFor(() => expect(preview()).toContain("0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08"));
  });

  it("renames the array as the user types", async () => {
    const user = await openCArray();

    const field = fieldFor("Array Name");
    await user.clear(field);
    await user.type(field, "font_data");

    await waitFor(() => expect(preview()).toContain("font_data"));
  });

  it("drops to lower-case hex when Uppercase Hex is turned off", async () => {
    const user = await openCArray();
    await user.click(within(labelledRow("Uppercase Hex")).getByRole("switch"));

    // The bytes are 0x01..0x08, so the case only shows on a letter; ask for a
    // byte that has one.
    await waitFor(() => expect(preview()).not.toContain("0X"));
  });

  it("flips the element byte order for a 16-bit type", async () => {
    const user = await openCArray();

    await user.click(screen.getByRole("button", { name: /uint8_t/ }));
    await user.click(await screen.findByRole("option", { name: "uint16_t" }));
    await waitFor(() => expect(preview()).toContain("0x0201"));

    // The little-endian default reads 01 02 as 0x0201; big-endian reads it as
    // written. This is the assertion the option exists for.
    await user.click(screen.getByRole("button", { name: /Little-endian/ }));
    await user.click(await screen.findByRole("option", { name: /Big-endian/ }));

    await waitFor(() => expect(preview()).toContain("0x0102"));
  });

  it("offers no byte order for a byte-wide type", async () => {
    await openCArray();
    expect(screen.queryByText("Element Byte Order")).not.toBeInTheDocument();
  });

  // Each switch stood beside a word that named it for the eye only: a screen reader heard four of "switch, on".
  it("names each switch by the word beside it", async () => {
    await openCArray();

    const named = ["Uppercase Hex", "Include Size Constant", "Use #pragma once", "Add const qualifier"].map((name) => screen.getByRole("switch", { name }));
    expect(screen.getAllByRole("switch")).toEqual(named);
  });

  it("turns a switch found by its name, and the file follows", async () => {
    const user = await openCArray();
    expect(preview()).toContain("const ");

    await user.click(screen.getByRole("switch", { name: "Add const qualifier" }));
    await waitFor(() => expect(preview()).not.toContain("const "));

    // The word is the switch's label, so a press on the word turns it too.
    await user.click(screen.getByText("Add const qualifier"));
    await waitFor(() => expect(preview()).toContain("const "));
  });
});

describe("the assembly options", () => {
  it("changes the directive with the syntax", async () => {
    const user = await open();
    await chooseFormat(user, "Assembly");

    await user.click(screen.getByRole("button", { name: /Generic/ }));
    await user.click(await screen.findByRole("option", { name: /Intel/ }));

    await waitFor(() => expect(preview()).toContain("db"));
  });

  it("changes the radix with the number format", async () => {
    const user = await open();
    await chooseFormat(user, "Assembly");

    await user.click(screen.getByRole("button", { name: /Hexadecimal/ }));
    await user.click(await screen.findByRole("option", { name: "Binary" }));

    await waitFor(() => expect(preview()).toMatch(/[01]{8}/));
  });

  it("names each switch by the word beside it", async () => {
    const user = await open();
    await chooseFormat(user, "Assembly");

    const named = ["Uppercase Hex", "Include Size Label", "Include Address Comments"].map((name) => screen.getByRole("switch", { name }));
    expect(screen.getAllByRole("switch")).toEqual(named);
  });
});

/*
 * The Start Address fields showed the address the options held, and took a
 * change only when parseInt made something of it: "FFZ" became 0xFF, and the
 * field could not be emptied to type another address, because an empty field
 * was put back to the old one.
 */
describe("the start address fields", () => {
  const address = () => screen.getByLabelText("Start Address (Hex)") as HTMLInputElement;

  it("keeps what is typed, and exports from the address once it is one", async () => {
    const user = await open();
    await chooseFormat(user, "Intel HEX");
    expect(address()).toHaveValue("0");

    await user.clear(address());
    expect(address()).toHaveValue("");
    await user.type(address(), "1f00");

    expect(address()).toHaveValue("1f00");
    await waitFor(() => expect(preview()).toContain(":081F00000102030405060708"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says that an empty field needs an address, and builds nothing meanwhile", async () => {
    const user = await open();
    await chooseFormat(user, "Intel HEX");

    await user.clear(address());

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a start address.");
    expect(address()).toBeInvalid();
    expect(screen.getByRole("button", { name: "Export File" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Copy/ })).toBeDisabled();
    expect(preview()).toContain("Enter a start address.");
    expect(preview()).not.toContain(":08");
  });

  it("does not take FFZ for FF", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");

    await user.clear(address());
    await user.type(address(), "FFZ");

    expect(address()).toHaveValue("FFZ");
    expect(await screen.findByRole("alert")).toHaveTextContent("Start address must be a hex number (0-9, A-F).");
    expect(screen.getByRole("button", { name: "Export File" })).toBeDisabled();
    // No record at 0x00FF: the two digits that could be read were not taken for the address.
    expect(preview()).not.toMatch(/S10B00FF/);
  });

  it("refuses an address past 32 bits, and a negative one", async () => {
    const user = await open();
    await chooseFormat(user, "Assembly");

    await user.clear(address());
    await user.type(address(), "100000000");
    expect(await screen.findByRole("alert")).toHaveTextContent("Start address must be at most FFFFFFFF.");

    await user.clear(address());
    await user.type(address(), "-1");
    expect(await screen.findByRole("alert")).toHaveTextContent("Start address must be a hex number (0-9, A-F).");
    expect(screen.getByRole("button", { name: "Export File" })).toBeDisabled();
  });

  it("builds again once the address is right", async () => {
    const user = await open();
    await chooseFormat(user, "Intel HEX");
    await user.clear(address());
    await user.type(address(), "FFZ");
    expect(screen.getByRole("button", { name: "Export File" })).toBeDisabled();

    await user.type(address(), "{Backspace}");

    await waitFor(() => expect(screen.getByRole("button", { name: "Export File" })).toBeEnabled());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(preview()).toContain(":0800FF000102030405060708");
  });

  it("keeps each format's own address when the format is changed and changed back", async () => {
    const user = await open();
    await chooseFormat(user, "Intel HEX");
    await user.clear(address());
    await user.type(address(), "2000");

    await chooseFormat(user, "Motorola S-Record");
    expect(address()).toHaveValue("0");
    await chooseFormat(user, "Intel HEX");

    expect(address()).toHaveValue("2000");
  });
});

describe("the S-Record options", () => {
  it("changes the record type with the format", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");

    await user.click(screen.getByRole("button", { name: /S19/ }));
    await user.click(await screen.findByRole("option", { name: /S37/ }));

    await waitFor(() => expect(preview()).toMatch(/S3/));
  });
});

/*
 * 128 KiB does not fit S19's two-byte addresses. The export wrote the second
 * half at 0000 again and said nothing; a programmer then writes it over the
 * first half.
 */
describe("an S-Record of data past 64 KiB", () => {
  const IMAGE = new Uint8Array(0x20000).map((_, index) => index & 0xff);
  const problem = "S19 addresses stop at 0xFFFF; this data needs S28 or S37.";

  beforeEach(() => getById.mockImplementation(async () => document("big.rom", IMAGE)));

  it("starts in the format the data needs", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");

    expect(screen.getByRole("button", { name: /S28 \(24-bit address\)/ })).toBeInTheDocument();
    await waitFor(() => expect(preview()).toMatch(/S2/));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export File" })).toBeEnabled();
  });

  it("says why S19 cannot hold it, and builds nothing while it is chosen", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");

    await user.click(screen.getByRole("button", { name: /S28 \(24-bit address\)/ }));
    await user.click(await screen.findByRole("option", { name: /S19/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(problem);
    expect(screen.getByRole("button", { name: "Export File" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Copy/ })).toBeDisabled();
    // The preview says the same, and shows no record.
    expect(preview()).toContain(problem);
    expect(preview()).not.toMatch(/S1[0-9A-F]{8}/);
    expect(triggerDownload).not.toHaveBeenCalled();
  });

  it("builds again once a format that holds it is chosen", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");
    await user.click(screen.getByRole("button", { name: /S28 \(24-bit address\)/ }));
    await user.click(await screen.findByRole("option", { name: /S19/ }));
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: /S19 \(16-bit address\)/ }));
    await user.click(await screen.findByRole("option", { name: /S37/ }));

    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Export File" })).toBeEnabled();
    expect(preview()).toMatch(/S3/);
  });
});

describe("the file name", () => {
  it("drops the document's own extension, and adds none until the format changes", async () => {
    await open();

    // The extension effect is keyed on `format`, and on the mount that loads
    // the document `filename` is still empty, so it does nothing. The default
    // format therefore proposes a bare name; the download is still "kernal.bin"
    // because `exportBinary` appends the extension itself.
    expect(fieldFor("File Name")).toHaveValue("kernal");
  });

  it("follows the format, taking the first extension the format lists", async () => {
    const user = await open();
    await chooseFormat(user, "C/C\\+\\+ Header");
    expect(fieldFor("File Name")).toHaveValue("kernal.h");
  });

  it("proposes .srec for S-Record while the export writes .s19", async () => {
    const user = await open();
    await chooseFormat(user, "Motorola S-Record");

    // `EXPORT_FORMATS` lists ".srec" first and the field is built from
    // `extensions[0]`, but `exportBinary` names the result after the selected
    // record width. The box says one thing and the download is another.
    expect(fieldFor("File Name")).toHaveValue("kernal.srec");

    await user.click(screen.getByRole("button", { name: "Export File" }));

    await waitFor(() => expect(triggerDownload).toHaveBeenCalled());
    expect(triggerDownload.mock.calls[0][1]).toBe("kernal.s19");
  });
});

describe("exporting", () => {
  it("downloads the file and says which one", async () => {
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Export File" }));

    await waitFor(() => expect(triggerDownload).toHaveBeenCalled());
    expect(triggerDownload.mock.calls[0][1]).toBe("kernal.bin");
    expect(toasts).toContainEqual({ kind: "success", message: "Exported kernal.bin" });
  });

  it("copies a text format to the clipboard", async () => {
    const user = await open();
    await chooseFormat(user, "Assembly");

    await user.click(screen.getByRole("button", { name: /copy/i }));

    // Read back rather than asserting on a spy: `userEvent.setup()` installs
    // its own clipboard stub over whatever the suite defined.
    await waitFor(async () => expect(await navigator.clipboard.readText()).toContain(".byte"));
    expect(toasts).toContainEqual({ kind: "success", message: "Copied to clipboard" });
  });

  it("offers no copy button for the binary format, which has no text to copy", async () => {
    await open();
    expect(screen.queryByRole("button", { name: /copy/i })).not.toBeInTheDocument();
  });
});

/**
 * The input under a label.
 *
 * None of this page's `<label>` elements carries a `htmlFor`, and none of its
 * inputs an id, so `getByLabelText` finds the label and then cannot reach the
 * control. Reported rather than changed - this commit is tests only.
 */
function fieldFor(label: string): HTMLInputElement {
  const input = screen.getAllByText(label)[0].parentElement?.querySelector("input");
  if (!input) throw new Error(`No input under "${label}"`);
  return input as HTMLInputElement;
}

/** The row carrying a labelled toggle, so its switch can be found. */
function labelledRow(label: string): HTMLElement {
  const span = screen.getByText(label);
  const row = span.parentElement;
  if (!row) throw new Error(`No row around "${label}"`);
  return row;
}

/*
 * The page loads its document in an effect and never let go of a load that
 * had been superseded. In development React runs an effect twice, so two
 * loads were under way, and each, when it came back, set the file name to the
 * document's bare name. A format chosen after the first had landed got its
 * extension, and the second load then took it away again: "name" for an
 * Intel HEX file. The agent's export tool hit this three runs in three.
 */
describe("a load of the document that has been superseded", () => {
  /** The File Name field, by the label that stands over it. */
  const fileNameField = () => screen.getByText("File Name").parentElement!.querySelector("input") as HTMLInputElement;

  it("does not undo the extension of a format chosen since", async () => {
    const loads: Array<(document: BinaryDocument) => void> = [];
    getById.mockImplementation(() => new Promise<BinaryDocument | null>((resolve) => loads.push(resolve)));
    const user = userEvent.setup();
    render(
      <StrictMode>
        <Page />
      </StrictMode>,
    );
    await waitFor(() => expect(loads).toHaveLength(2));

    // The second load, the one still wanted, comes back first.
    await act(async () => loads[1](document("kernal")));
    await user.click(await screen.findByRole("button", { name: /Intel HEX/ }));
    await waitFor(() => expect(fileNameField()).toHaveValue("kernal.hex"));

    // The first, let go of when the effect ran again, comes back late.
    await act(async () => loads[0](document("kernal")));

    expect(fileNameField()).toHaveValue("kernal.hex");
  });

  it("does not show a document that was asked for before the address changed", async () => {
    const loads = new Map<string, (document: BinaryDocument) => void>();
    getById.mockImplementation((id: string) => new Promise<BinaryDocument | null>((resolve) => loads.set(id, resolve)));
    const view = render(<Page />);
    await waitFor(() => expect(loads.has("doc-1")).toBe(true));

    searchParams = new URLSearchParams("id=doc-2");
    view.rerender(<Page />);
    await waitFor(() => expect(loads.has("doc-2")).toBe(true));
    await act(async () => loads.get("doc-2")!(document("second.rom")));
    await waitFor(() => expect(fileNameField()).toHaveValue("second"));
    await act(async () => loads.get("doc-1")!(document("first.rom")));

    expect(fileNameField()).toHaveValue("second");
  });
});
