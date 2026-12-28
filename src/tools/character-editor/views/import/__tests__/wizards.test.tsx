/**
 * The import wizards: the hub, and the four format wizards that were untested.
 *
 * Each is driven with a real file of its format through the hidden file input,
 * so the assertion is that the wizard parsed what it was given and offered the
 * right glyph count - not that a mocked parser was called. The parsers
 * themselves have their own suites in `lib/import/__tests__/`.
 *
 * The image wizard is not here: it needs `URL.createObjectURL`, which jsdom
 * does not implement, and its path is covered end to end in
 * `e2e/import-export.spec.ts`.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor/import"));

const save = jest.fn();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save, characterSets: [], loading: false, error: null }),
}));

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  // The importers' previews, which are measured from when they appear.
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { Page as ImportHub } from "../Page";
import { Page as BdfImport } from "../bdf/Page";
import { Page as PsfImport } from "../psf/Page";
import { Page as TextImport } from "../text/Page";
import { Page as BinaryImport } from "../binary/Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

/** An 8x8 BDF with two glyphs. */
const BDF = `STARTFONT 2.1
FONT -test-fixed-medium-r-normal--8-80-75-75-c-80-iso10646-1
SIZE 8 75 75
FONTBOUNDINGBOX 8 8 0 0
CHARS 2
STARTCHAR A
ENCODING 65
DWIDTH 8 0
BBX 8 8 0 0
BITMAP
${Array(8).fill("FF").join("\n")}
ENDCHAR
STARTCHAR B
ENCODING 66
DWIDTH 8 0
BBX 8 8 0 0
BITMAP
${Array(8).fill("81").join("\n")}
ENDCHAR
ENDFONT
`;

/** A PSF1 font: magic, mode, height, then 256 glyphs of 8 rows. */
function psf1(): Uint8Array {
  return new Uint8Array([0x36, 0x04, 0x00, 8, ...new Array(256 * 8).fill(0xaa)]);
}

/** A PSF2 font of three 8x8 glyphs whose Unicode table says they are B, A and an e with an acute accent, in that order. */
function psf2WithTable(): Uint8Array {
  const header = new Uint8Array(32);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x864ab572, true);
  view.setUint32(8, 32, true);
  view.setUint32(12, 1, true);
  view.setUint32(16, 3, true);
  view.setUint32(20, 8, true);
  view.setUint32(24, 8, true);
  view.setUint32(28, 8, true);
  const table = [0x42, 0x41, 0xe9].flatMap((code) => [...new TextEncoder().encode(String.fromCodePoint(code)), 0xff]);
  return new Uint8Array([...header, ...new Array(3 * 8).fill(0xaa), ...table]);
}

/** 8x8 glyphs as raw ROM bytes. */
function rom(characterCount: number): Uint8Array {
  return new Uint8Array(characterCount * 8).fill(0b10101010);
}

function renderPage(node: React.ReactElement) {
  return render(<ToolProvider config={characterEditorConfig}>{node}</ToolProvider>);
}

/** Hand `file` to the wizard's hidden file input. */
async function upload(user: ReturnType<typeof userEvent.setup>, file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  expect(input).not.toBeNull();
  await user.upload(input, file);
}

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return 4000;
    },
  });
});

beforeEach(() => {
  installCanvas2D();
  push.mockReset();
  save.mockReset().mockResolvedValue(undefined);
});

afterEach(uninstallCanvas2D);

describe("the import hub", () => {
  it("offers every import format", () => {
    renderPage(<ImportHub />);
    for (const format of [/binary/i, /image/i, /font/i, /text/i]) {
      expect(screen.getAllByText(format).length).toBeGreaterThan(0);
    }
  });

  it("links each format to its own wizard", () => {
    renderPage(<ImportHub />);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs.some((href) => href?.includes("/import/binary"))).toBe(true);
  });
});

describe("the BDF wizard", () => {
  it("starts by asking for a file", () => {
    renderPage(<BdfImport />);
    expect(screen.getAllByText(/bdf/i).length).toBeGreaterThan(0);
  });

  it("parses a dropped font and moves on", async () => {
    const user = userEvent.setup();
    renderPage(<BdfImport />);

    await upload(user, new File([BDF], "test.bdf", { type: "text/plain" }));

    // Two glyphs in the fixture; the wizard shows what it found before the
    // user commits to importing it.
    await waitFor(() => expect(screen.getAllByText(/2/).length).toBeGreaterThan(0));
  });

  /** The wizard at its options, for the two-glyph font (codes 65 and 66). */
  async function options() {
    const user = userEvent.setup();
    renderPage(<BdfImport />);
    await upload(user, new File([BDF], "test.bdf", { type: "text/plain" }));
    await screen.findByText("test.bdf");
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    return (label: string) => screen.findByLabelText(label) as Promise<HTMLInputElement>;
  }
  /** Type over a field one key at a time, as a keyboard does, without leaving it. */
  const type = (field: HTMLInputElement, text: string) => {
    fireEvent.focus(field);
    for (let i = 0; i <= text.length; i++) fireEvent.change(field, { target: { value: text.slice(0, i) } });
  };

  // Each key was clamped as it came: an emptied Width was 1 at once, and 40 was 16 before the field was left.
  it("lets a width be cleared and typed, says 40 is out of range, and takes the most when the field is left", async () => {
    const field = await (await options())("Width");

    type(field, "12");
    expect(field.value).toBe("12");
    type(field, "40");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field.value).toBe("40");

    fireEvent.blur(field);
    expect(field.value).toBe("16");
  });

  it("holds the first code at the last, and the last at the first", async () => {
    const labelled = await options();
    const start = await labelled("Start Code");
    const end = await labelled("End Code");
    expect([start.value, end.value]).toEqual(["65", "66"]);

    type(start, "90");
    fireEvent.blur(start);
    expect(start.value).toBe("66");

    type(end, "3");
    fireEvent.blur(end);
    expect(end.value).toBe("66");
  });

  it("reports a file that is not a font", async () => {
    const user = userEvent.setup();
    renderPage(<BdfImport />);

    await upload(user, new File(["not a font at all"], "broken.bdf", { type: "text/plain" }));

    // The parse is asynchronous, so the message only replaces the spinner once
    // it has actually run - waiting on the spinner leaving is what makes this
    // assert the outcome rather than the intermediate state.
    await waitFor(() => expect(screen.queryByText(/Parsing font/i)).not.toBeInTheDocument(), {
      timeout: 3000,
    });
    expect(screen.getByText("No glyphs found in BDF file")).toBeInTheDocument();
  });
});

describe("the PSF wizard", () => {
  it("starts by asking for a file", () => {
    renderPage(<PsfImport />);
    expect(screen.getAllByText(/psf/i).length).toBeGreaterThan(0);
  });

  it("parses a PSF1 font", async () => {
    const user = userEvent.setup();
    renderPage(<PsfImport />);

    await upload(user, new File([new Uint8Array(psf1())], "console.psf", { type: "application/octet-stream" }));

    await waitFor(() => expect(screen.getAllByText(/256/).length).toBeGreaterThan(0));
    // A font with no Unicode table has only its own order to go by.
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    expect(await screen.findByText("Start Glyph")).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Place glyphs by the font's Unicode table" })).toBeNull();
  });

  // Nine anchors for a font fitted to another size, the chosen one a border's color.
  it("says which anchor a resized font is placed by", async () => {
    const user = userEvent.setup();
    renderPage(<PsfImport />);
    await upload(user, new File([new Uint8Array(psf1())], "console.psf", { type: "application/octet-stream" }));
    await screen.findByText("console.psf");
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    const width = (await screen.findByLabelText("Target Width")) as HTMLInputElement;
    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "12" } });
    fireEvent.blur(width);

    const anchors = within(await screen.findByRole("group", { name: "Anchor Point (for resize)" })).getAllByRole("button");
    const chosen = () => anchors.filter((anchor) => anchor.getAttribute("aria-pressed") === "true").map((anchor) => anchor.textContent);
    expect(anchors).toHaveLength(9);
    expect(chosen()).toHaveLength(1);

    await user.click(anchors.find((anchor) => anchor.textContent === "Center")!);
    expect(chosen()).toEqual(["Center"]);
  });

  it("lets a target width be typed, and holds the range of glyphs inside the font", async () => {
    const user = userEvent.setup();
    renderPage(<PsfImport />);
    await upload(user, new File([new Uint8Array(psf1())], "console.psf", { type: "application/octet-stream" }));
    await screen.findByText("console.psf");
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    const width = (await screen.findByLabelText("Target Width")) as HTMLInputElement;
    const end = screen.getByLabelText("End Glyph") as HTMLInputElement;

    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "" } });
    fireEvent.change(width, { target: { value: "1" } });
    fireEvent.change(width, { target: { value: "12" } });
    expect(width.value).toBe("12");
    fireEvent.blur(width);
    expect(width.value).toBe("12");

    // 256 glyphs: the last is 255.
    fireEvent.change(end, { target: { value: "900" } });
    expect(end).toHaveAttribute("aria-invalid", "true");
    fireEvent.blur(end);
    expect(end.value).toBe("255");
  });

  /*
   * The page read the table and said "Unicode table: Yes", and placed the
   * glyphs by their order in the font all the same.
   */
  it("offers to place a font's glyphs by its Unicode table, and says which codes stay blank", async () => {
    const user = userEvent.setup();
    renderPage(<PsfImport />);
    await upload(user, new File([new Uint8Array(psf2WithTable())], "console.psfu", { type: "application/octet-stream" }));
    await screen.findByText("console.psfu");
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    const byUnicode = await screen.findByRole("switch", { name: "Place glyphs by the font's Unicode table" });
    // By the font's order to begin with, as it always was.
    expect(byUnicode).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("Start Glyph")).toBeInTheDocument();
    expect(screen.getByText("3 characters will be imported")).toBeInTheDocument();

    await user.click(byUnicode);

    expect(byUnicode).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Start Code")).toBeInTheDocument();
    expect(screen.getByText("End Code")).toBeInTheDocument();
    // Codes 0 to 255: the table has three of them.
    expect(screen.getByText("3 characters will be imported, 253 codes with no glyph left blank")).toBeInTheDocument();
    expect(screen.getByText("The font's table has 3 codes")).toBeInTheDocument();

    await user.click(byUnicode);
    expect(screen.getByText("Start Glyph")).toBeInTheDocument();
    expect(screen.getByText("3 characters will be imported")).toBeInTheDocument();
  });
});

describe("the binary wizard", () => {
  it("starts by asking for a ROM", () => {
    renderPage(<BinaryImport />);
    expect(screen.getAllByText(/binary|rom/i).length).toBeGreaterThan(0);
  });

  it("reads a ROM and reports how many characters it holds", async () => {
    const user = userEvent.setup();
    renderPage(<BinaryImport />);

    await upload(user, new File([new Uint8Array(rom(64))], "chargen.bin", { type: "application/octet-stream" }));

    // 64 glyphs of 8 bytes: the count is derived from the file size and the
    // chosen dimensions, so it is the first thing that would break.
    // 64 glyphs of 8 rows, one byte per row.
    await waitFor(() => expect(screen.getAllByText("512 bytes").length).toBeGreaterThan(0));
    expect(screen.getAllByText("chargen.bin").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /^next$/i }));

    await waitFor(() => expect(screen.getByText("Character Set Details")).toBeInTheDocument());

    // Naming the set is what unlocks the configure step, where the character
    // count derived from the file size is shown.
    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Chargen" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));

    await waitFor(() => expect(screen.getAllByText(/64/).length).toBeGreaterThan(0));
  });
});

/*
 * A .64c starts with the two bytes of the address it loads at. The wizard
 * took only five extensions, .64c not among them, and had no way to leave
 * bytes out: read as ROM, the two shift every character by two rows.
 */
describe("the binary wizard, of a file with a header before its ROM", () => {
  /** The wizard at its configure step, for `file`. */
  async function configuring(file: File) {
    const user = userEvent.setup({ applyAccept: false });
    renderPage(<BinaryImport />);
    await upload(user, file);
    await waitFor(() => expect(screen.getAllByText(file.name).length).toBeGreaterThan(0));
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    await waitFor(() => expect(screen.getByText("Character Set Details")).toBeInTheDocument());
    fireEvent.change(screen.getAllByRole("textbox")[0], { target: { value: "Chargen" } });
    await user.click(screen.getByRole("button", { name: /^next$/i }));
    return screen.findByLabelText("Skip Leading Bytes") as Promise<HTMLInputElement>;
  }

  it("skips the load address of a .64c, and counts the characters of what is left", async () => {
    const skip = await configuring(new File([new Uint8Array([0x00, 0x38, ...rom(64)])], "chargen.64c"));

    expect(skip.value).toBe("2");
    // 514 bytes in the file, 512 of them ROM: 64 characters, where 514 bytes made 64 and a remainder.
    expect(screen.getByText(/8 bytes\/char = 64 characters/)).toBeInTheDocument();
  });

  // The size fields here are the add page's: they say what they take in a line under them.
  it("says what a width takes while one outside it is typed, and takes the most when the field is left", async () => {
    await configuring(new File([new Uint8Array(rom(64))], "901225-01.u5"));
    const width = screen.getByLabelText("Width (pixels)") as HTMLInputElement;

    fireEvent.change(width, { target: { value: "40" } });
    expect(await screen.findByText("Width takes 1–16 pixels.")).toBeInTheDocument();
    expect(width.value).toBe("40");

    fireEvent.blur(width);
    expect(width.value).toBe("16");
    expect(screen.queryByText("Width takes 1–16 pixels.")).toBeNull();
  });

  it("skips nothing of a file with no such header, until told to", async () => {
    const skip = await configuring(new File([new Uint8Array(rom(64))], "901225-01.u5"));
    expect(skip.value).toBe("0");

    fireEvent.change(skip, { target: { value: "8" } });
    fireEvent.blur(skip);

    expect(screen.getByText(/8 bytes\/char = 63 characters/)).toBeInTheDocument();
  });

  it("says a skip past the file's end is out of range, and skips the whole file when the field is left", async () => {
    const skip = await configuring(new File([new Uint8Array(rom(64))], "901225-01.u5"));

    fireEvent.change(skip, { target: { value: "9999" } });
    expect(skip).toHaveAttribute("aria-invalid", "true");
    fireEvent.blur(skip);

    expect(skip.value).toBe("512");
  });
});

describe("the text wizard", () => {
  it("starts on its first step", () => {
    renderPage(<TextImport />);
    expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
  });

  // The field said 16 was its most and took 40.
  it("holds a character's width to its range, which it only declared", async () => {
    renderPage(<TextImport />);
    const width = screen.getByLabelText("Width") as HTMLInputElement;

    fireEvent.change(width, { target: { value: "40" } });
    expect(width).toHaveAttribute("aria-invalid", "true");
    fireEvent.blur(width);

    expect(width.value).toBe("16");
  });

  it("parses pasted hex into characters", async () => {
    const user = userEvent.setup();
    renderPage(<TextImport />);

    const field = screen.getByRole("textbox");
    await user.click(field);
    await user.paste("FF 81 81 81 81 81 81 FF");

    await waitFor(() => expect(screen.getAllByText(/1/).length).toBeGreaterThan(0));
  });
});
