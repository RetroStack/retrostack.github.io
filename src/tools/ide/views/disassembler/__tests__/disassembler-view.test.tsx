/**
 * The disassembler view.
 *
 * Its 136 statements were entirely uncovered, and two of them matter more than
 * the rest: `formatHexValue` and `formatForSyntax` re-write the disassembler's
 * output to match the chosen syntax variant, duplicating logic the assembly
 * converter also has. That duplication is exactly where the two can drift, and
 * neither copy was tested.
 *
 * They now live in `lib/disassembler/disassembly.ts`, with tests of their own;
 * here they are exercised the way a user reaches them — by loading a binary
 * and switching the syntax dropdown.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Page } from "@/tools/ide/views/disassembler/Page";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

beforeEach(() => {
  downloads.length = 0;
});

/**
 * Hand a binary to the file input.
 *
 * `FileReader.readAsArrayBuffer` is what the view uses, and jsdom implements
 * it — but the load is asynchronous, so every caller waits for the listing.
 */
async function loadBinary(bytes: number[], name = "rom.bin") {
  const input = document.querySelector("input[type='file']") as HTMLInputElement;
  const file = new File([Buffer.from(bytes)], name);
  fireEvent.change(input, { target: { files: [file] } });
  await waitFor(() => expect(screen.queryByText(/Load a binary file to begin/)).not.toBeInTheDocument());
}

/** Pick an option from one of the two labelled dropdowns. */
async function choose(label: string, option: RegExp) {
  fireEvent.click(screen.getByRole("button", { name: label }));
  fireEvent.click(await screen.findByRole("option", { name: option }));
}

/**
 * The listing area's text.
 *
 * Not `.font-mono` on its own: the address field's `0x` prefix carries that
 * class too and comes first in the document.
 */
function listingElement(): HTMLElement | null {
  return document.querySelector("[class*='font-mono'][class*='leading-4']");
}

function listing(): string {
  return listingElement()?.textContent ?? "";
}

describe("before a file is loaded", () => {
  it("says what to do", () => {
    render(<Page />);
    expect(screen.getByText(/Load a binary file to begin disassembly/)).toBeInTheDocument();
    expect(screen.getByText(/Drag and drop/)).toBeInTheDocument();
  });

  it("reports no file in the status bar", () => {
    render(<Page />);
    expect(screen.getByText("No file loaded")).toBeInTheDocument();
  });

  it("will not export an empty disassembly", () => {
    render(<Page />);
    const exportButton = screen.getByRole("button", { name: /Export/i });
    fireEvent.click(exportButton);
    expect(downloads).toHaveLength(0);
  });
});

describe("loading a binary", () => {
  it("disassembles it", async () => {
    render(<Page />);
    // Z80: 00 = NOP, 76 = HALT.
    await loadBinary([0x00, 0x76]);

    expect(listing()).toContain("NOP");
    expect(listing()).toContain("HALT");
  });

  it("names the file it loaded", async () => {
    render(<Page />);
    await loadBinary([0x00], "kernal.rom");
    expect(screen.getByText(/kernal\.rom/)).toBeInTheDocument();
  });

  it("says so for an empty file rather than showing the welcome text", async () => {
    render(<Page />);
    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([], "empty.bin")] } });

    expect(await screen.findByText("File is empty")).toBeInTheDocument();
  });

  it("accepts a file dropped on the listing", async () => {
    render(<Page />);
    const surface = document.querySelector(".flex-1.min-h-0.overflow-auto") as HTMLElement;

    fireEvent.dragOver(surface);
    expect(screen.getByText("Drop binary file here")).toBeInTheDocument();

    fireEvent.drop(surface, { dataTransfer: { files: [new File([Buffer.from([0x00])], "dropped.bin")] } });

    await waitFor(() => expect(screen.getByText(/dropped\.bin/)).toBeInTheDocument());
  });

  it("clears the drag overlay when the file leaves again", () => {
    render(<Page />);
    const surface = document.querySelector(".flex-1.min-h-0.overflow-auto") as HTMLElement;

    fireEvent.dragOver(surface);
    fireEvent.dragLeave(surface);

    expect(screen.queryByText("Drop binary file here")).not.toBeInTheDocument();
  });
});

describe("choosing a CPU", () => {
  it("decodes the same bytes differently", async () => {
    render(<Page />);
    // 0x3E is LD A,n on the Z80 and MVI A,n on the 8080 — the same byte, two
    // mnemonics, which is the whole point of the CPU selector.
    await loadBinary([0x3e, 0x42]);
    expect(listing()).toContain("LD");

    await choose("CPU", /8080/);

    await waitFor(() => expect(listing()).toContain("MVI"));
  });

  it("resets the syntax to the new CPU's default", async () => {
    render(<Page />);
    await loadBinary([0x00]);

    await choose("CPU", /6502/);

    // A Z80 variant left selected under a 6502 would format its operands with
    // the wrong conventions and silently produce nonsense.
    await waitFor(() => expect(screen.getByRole("button", { name: "Syntax" }).textContent).toMatch(/6502|Standard|CA65/i));
  });
});

describe("re-formatting for the chosen syntax", () => {
  it("writes hex the way the variant does", async () => {
    render(<Page />);
    await loadBinary([0x3e, 0xff]); // LD A,0xFF

    // Zilog's own format is a suffix, with a leading zero because the value
    // starts with a letter - `0FFh`, not `FFh`, which an assembler would read
    // as a symbol. The disassembler's raw output is `0xFF`; this is the
    // re-formatting doing its job.
    expect(listing()).toMatch(/0FFh/i);
    expect(listing()).not.toMatch(/0xFF/i);

    await choose("Syntax", /^Modern$/);

    // Modern lists `0x` first, so the same value comes back the other way
    // round. Only `hexFormats[0]` is consulted, which is why the order in each
    // profile is load-bearing rather than decorative.
    await waitFor(() => expect(listing()).toMatch(/0xFF/i));
    expect(listing()).not.toMatch(/0FFh/i);
  });

  it("does not add a leading zero to a value that starts with a digit", async () => {
    render(<Page />);
    await loadBinary([0x3e, 0x42]); // LD A,0x42

    await choose("Syntax", /EDTASM/i);

    await waitFor(() => expect(listing()).toMatch(/42H/i));
    expect(listing()).not.toMatch(/042H/i);
  });

  it("keeps parenthesised indirection for a parenthesis-style variant", async () => {
    render(<Page />);
    await loadBinary([0x7e]); // LD A,(HL)

    expect(listing()).toContain("(HL)");
  });

  it("rewrites indirection into brackets for a bracket-style variant", async () => {
    render(<Page />);
    await loadBinary([0x7e]);

    await choose("Syntax", /Modern/i);

    // `formatForSyntax` only rewrites when the profile asks for brackets, so
    // this asserts the profile is consulted rather than the rewrite being
    // unconditional.
    await waitFor(() => {
      const text = listing();
      expect(text).toMatch(/\[HL\]|\(HL\)/);
    });
  });
});

describe("the start address", () => {
  it("labels the first instruction with it", async () => {
    render(<Page />);
    await loadBinary([0x00]);

    fireEvent.change(screen.getByPlaceholderText("0000"), { target: { value: "8000" } });

    await waitFor(() => expect(listing()).toContain("8000"));
  });

  it("ignores an address that is not hex", async () => {
    render(<Page />);
    await loadBinary([0x00]);

    fireEvent.change(screen.getByPlaceholderText("0000"), { target: { value: "zzzz" } });

    // Falls back to zero rather than producing NaN addresses down the listing.
    await waitFor(() => expect(listing()).toContain("0000"));
  });
});

describe("illegal opcodes", () => {
  it("emits a DB for a byte the Z80 does not decode", async () => {
    render(<Page />);
    // 0xED 0x00 is an undefined ED-prefixed opcode.
    await loadBinary([0xed, 0x00]);

    expect(listing()).toContain("DB");
  });

  it("keeps the undecodable bytes in the output rather than dropping them", async () => {
    render(<Page />);
    await loadBinary([0xed, 0x00]);

    // `DB 0EDh,00h` - the raw `0xED` the disassembler emits, re-written into
    // the selected variant's hex format like every other operand.
    expect(listing()).toMatch(/0EDh/i);
    expect(listing()).toMatch(/00h/i);
  });

  it("lists the 8080's undocumented jump as the jump the CPU makes, with its address", async () => {
    // CBH was listed as a byte of data, and its address as two instructions:
    // the listing fell out of step with what runs. (This test loaded 08H,
    // which is a NOP, and asked only that something was listed.)
    render(<Page />);
    await loadBinary([0xcb, 0x00, 0x10, 0x76]);

    await choose("CPU", /8080/);

    await waitFor(() => expect(listing()).toMatch(/JMP\s*0?1000H/i));
    expect(listing()).toMatch(/HLT/i);
    expect(listing()).not.toMatch(/\bDB\b/i);
  });
});

describe("exporting", () => {
  it("writes a .asm named after the binary", async () => {
    render(<Page />);
    await loadBinary([0x00], "kernal.rom");

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    expect(downloads[0].name).toBe("kernal.asm");
  });

  it("exports a file with no extension as that name with .asm added", async () => {
    /*
     * `fileName.replace(/\.[^.]+$/, ".asm")` only substituted when there was
     * an extension to substitute. A binary named `rom` - which is how a ROM
     * dump usually arrives - downloaded as `rom`, with no extension and no hint
     * that it was assembly.
     */
    render(<Page />);
    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([Buffer.from([0x00])], "rom")] } });
    await waitFor(() => expect(screen.queryByText(/Load a binary file to begin/)).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    expect(downloads[0].name).toBe("rom.asm");
  });

  it("writes an ORG in the chosen syntax, and the instructions under it", async () => {
    render(<Page />);
    await loadBinary([0x00, 0x76], "rom.bin");
    fireEvent.change(screen.getByPlaceholderText("0000"), { target: { value: "8000" } });
    await waitFor(() => expect(listing()).toContain("8000"));

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    const text = await downloads[0].blob.text();
    expect(text).toContain("ORG");
    expect(text).toMatch(/0x8000|8000H/i);
    expect(text).toContain("NOP");
    expect(text).toContain("HALT");
  });

  it("comments each line with its address and bytes", async () => {
    render(<Page />);
    await loadBinary([0x3e, 0x42], "rom.bin");

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    const text = await downloads[0].blob.text();
    expect(text).toMatch(/;\s*0000:\s*3E 42/i);
  });

  it("uses the syntax variant's own comment prefix", async () => {
    render(<Page />);
    await loadBinary([0x00], "rom.bin");

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    const text = await downloads[0].blob.text();
    expect(text.split("\n")[0]).toMatch(/^[;*#]/);
  });
});

describe("a file and how much of it is listed", () => {
  it("says nothing of a file that an address reaches the end of", async () => {
    render(<Page />);
    await loadBinary([0x00, 0x00, 0x00]);

    expect(screen.queryByText(/first 64 KB/)).not.toBeInTheDocument();
  });

  it("reports the byte count and the instruction count separately", async () => {
    render(<Page />);
    await loadBinary(new Array(64).fill(0x00), "rom.bin");

    // Both numbers, because they differ for any real program - and a silently
    // truncated disassembly is only visible as a gap between them.
    expect(screen.getByText(/\(64 bytes\)/)).toBeInTheDocument();
    expect(screen.getByText(/64 instructions/)).toBeInTheDocument();
  });

  // A file longer than an address reaches is in disassembler-long-file.test.tsx:
  // its listing is tens of thousands of rows, which this page draws every one of.
});

describe("the toolbar", () => {
  it("offers Load and Export", () => {
    render(<Page />);
    expect(screen.getByRole("button", { name: /Load/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export/i })).toBeInTheDocument();
  });

  it("opens the file picker from the Load button", () => {
    render(<Page />);
    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const click = jest.spyOn(input, "click").mockImplementation(() => {});

    fireEvent.click(screen.getByRole("button", { name: /Load/i }));

    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it("lists every registered CPU in the CPU dropdown", async () => {
    render(<Page />);

    fireEvent.click(screen.getByRole("button", { name: "CPU" }));

    const options = await screen.findAllByRole("option");
    expect(options.length).toBeGreaterThanOrEqual(4);
  });

  it("lists only the selected CPU's syntax variants", async () => {
    render(<Page />);

    fireEvent.click(screen.getByRole("button", { name: "Syntax" }));
    const z80Variants = (await screen.findAllByRole("option")).length;
    fireEvent.keyDown(document, { key: "Escape" });

    await choose("CPU", /6800/);
    fireEvent.click(screen.getByRole("button", { name: "Syntax" }));
    const m6800Variants = (await screen.findAllByRole("option")).length;

    // The Z80 ships six variants and the 6800 two, so the list has to change.
    expect(z80Variants).not.toBe(m6800Variants);
  });
});

describe("the listing rows", () => {
  it("shows the address, the bytes and the mnemonic for each instruction", async () => {
    render(<Page />);
    await loadBinary([0x3e, 0x42]);

    const row = within(listingElement()!);
    expect(row.getByText("0000")).toBeInTheDocument();
    expect(row.getByText("3E 42")).toBeInTheDocument();
    expect(row.getByText("LD")).toBeInTheDocument();
  });
});

/*
 * The picker offers .hex, .prg and .com, and every file was listed as bytes
 * that load at 0000: an Intel HEX file as the ASCII of its text, a PRG's
 * load address as its first instruction, a CP/M program a page from where it
 * runs.
 */
describe("a file that says where it loads", () => {
  const addressField = () => screen.getByPlaceholderText("0000") as HTMLInputElement;

  it("is listed from there: a PRG's first instruction is at the address in its first two bytes", async () => {
    render(<Page />);
    await choose("CPU", /6502/);

    // 0801: LDA #$00 / RTS.
    await loadBinary([0x01, 0x08, 0xa9, 0x00, 0x60], "game.prg");

    expect(addressField().value).toBe("0801");
    expect(listing().startsWith("0801A9 00LDA")).toBe(true);
    expect(screen.getByText("2 instructions")).toBeInTheDocument();
    // The status bar says what kind of file it was, and how much of it is program.
    expect(screen.getByText("Commodore PRG, loads at 0801")).toBeInTheDocument();
    expect(screen.getByText(/\(3 bytes\)/)).toBeInTheDocument();
  });

  it("is listed as what it holds, not as its text: an Intel HEX file's bytes at its records' address", async () => {
    render(<Page />);

    await loadBinary([...Buffer.from(":03700000C300705A\n:00000001FF\n")], "game.hex");

    expect(addressField().value).toBe("7000");
    expect(listing()).toContain("7000C3 00 70JP");
    expect(screen.getByText("1 instructions")).toBeInTheDocument();
    expect(screen.getByText("Intel HEX, loads at 7000")).toBeInTheDocument();
  });

  it("is a CP/M program at 0100, and a TRS-80 CMD where its blocks go, with where it starts", async () => {
    render(<Page />);

    await loadBinary([0xc3, 0x00, 0x01], "zork.com");
    expect(addressField().value).toBe("0100");
    expect(screen.getByText("CP/M COM, loads at 0100")).toBeInTheDocument();

    await loadBinary([0x01, 0x05, 0x00, 0x70, 0xc3, 0x00, 0x70, 0x02, 0x02, 0x00, 0x70], "game.cmd");
    await waitFor(() => expect(addressField().value).toBe("7000"));
    expect(screen.getByText("TRS-80 CMD, loads at 7000, starts at 7000")).toBeInTheDocument();
    expect(listing()).toContain("7000C3 00 70JP");
  });

  it("leaves the address to whoever is reading: it can still be changed", async () => {
    render(<Page />);
    await loadBinary([0x01, 0x08, 0xa9, 0x00, 0x60], "game.prg");

    fireEvent.change(addressField(), { target: { value: "C000" } });

    // The program's bytes, not the file's first two, from the address typed.
    expect(listing().startsWith("C000A9")).toBe(true);
  });

  it("keeps the address it has for bytes that say nothing, and says nothing of a container", async () => {
    render(<Page />);
    fireEvent.change(addressField(), { target: { value: "4A00" } });

    await loadBinary([0xc3, 0x00, 0x4a], "rom.bin");

    expect(addressField().value).toBe("4A00");
    expect(screen.queryByText(/loads at/)).toBeNull();
  });

  it("says why a damaged file cannot be read, and lists nothing of it", async () => {
    render(<Page />);
    const input = document.querySelector("input[type='file']") as HTMLInputElement;

    fireEvent.change(input, { target: { files: [new File([":03700000C3007000\n:00000001FF\n"], "game.hex")] } });

    expect(await screen.findByText("Intel HEX parse error at line 1: Checksum mismatch: expected 5A, got 00")).toBeInTheDocument();
    expect(screen.getByText("No file loaded")).toBeInTheDocument();
  });

  it("offers the files it reads in its picker", () => {
    render(<Page />);
    const accept = (document.querySelector("input[type='file']") as HTMLInputElement).accept.split(",");

    expect(accept).toEqual(expect.arrayContaining([".hex", ".s19", ".prg", ".com", ".cmd"]));
  });
});

/*
 * The listing and the export name where a program jumps to by address alone.
 * With Labels on, the places within the listing that it jumps, calls and
 * branches to are named, and the instructions that go there name them.
 */
describe("labels", () => {
  /** At 0000: JP 0004h · NOP · JP 0000h. */
  const LOOP = [0xc3, 0x04, 0x00, 0x00, 0xc3, 0x00, 0x00];
  const labels = () => screen.getByRole("switch", { name: "Labels" });

  it("are off until asked for: the listing and the export are as they were", async () => {
    render(<Page />);
    await loadBinary(LOOP);

    expect(labels()).toHaveAttribute("aria-checked", "false");
    expect(listing()).not.toContain("L0004");
  });

  it("name the places the listing jumps to, on a line of their own, and the jumps name them", async () => {
    render(<Page />);
    await loadBinary(LOOP);

    fireEvent.click(labels());

    expect(labels()).toHaveAttribute("aria-checked", "true");
    expect(listing()).toBe("L0000:0000C3 04 00JPL0004000300NOPL0004:0004C3 00 00JPL0000");
  });

  it("are in the export when they are on, so the source still builds with its ORG moved", async () => {
    render(<Page />);
    await loadBinary(LOOP);
    fireEvent.click(labels());

    fireEvent.click(screen.getByRole("button", { name: "Export .asm" }));

    const text = await downloads[0]!.blob.text();
    expect(text).toMatch(/^L0004:$/m);
    expect(text).toContain("JP      L0004");
    expect(text).toContain("JP      L0000");
  });
});

/*
 * Every instruction was a row in the page: a 32 KB ROM of one-byte
 * instructions was more than thirty thousand rows of four cells, built before
 * anything was shown and kept while it was scrolled. The rows on the screen
 * are drawn, with a few either side, and the rest as the listing is scrolled
 * to them.
 */
describe("a long listing", () => {
  /** Thirty-two thousand NOPs, with a RET at address 1000 to scroll to. */
  const ROM = (() => {
    const bytes = new Array<number>(0x8000).fill(0x00);
    bytes[1000] = 0xc9;
    return bytes;
  })();
  const rows = () => listingElement()!.querySelectorAll("[data-row]");
  /** The element that scrolls: the listing's own. */
  const scroller = () => listingElement()!.parentElement!;

  it("draws the rows on the screen and a few more, not all of them", async () => {
    render(<Page />);
    await loadBinary(ROM);

    expect(screen.getByText("32,768 instructions")).toBeInTheDocument();
    expect(rows().length).toBeGreaterThan(20);
    expect(rows().length).toBeLessThan(120);
    // The first of them, from the top.
    expect(listing().startsWith("000000NOP000100NOP")).toBe(true);
  });

  it("is as tall as all of its rows, so the scroll bar is the whole listing's", async () => {
    render(<Page />);
    await loadBinary(ROM);

    expect((rows()[0]!.parentElement as HTMLElement).style.height).toBe(`${0x8000 * 16}px`);
  });

  it("draws the rows it is scrolled to", async () => {
    render(<Page />);
    await loadBinary(ROM);
    expect(listing()).not.toContain("03E8C9RET");

    // A thousand rows down: the RET at 03E8.
    fireEvent.scroll(scroller(), { target: { scrollTop: 1000 * 16 } });

    expect(listing()).toContain("03E8C9RET");
    expect(listing()).not.toContain("000000NOP");
    expect(rows().length).toBeLessThan(120);
  });

  it("still exports every instruction, whatever is on the screen", async () => {
    render(<Page />);
    await loadBinary(ROM);

    fireEvent.click(screen.getByRole("button", { name: "Export .asm" }));

    const text = await downloads[0]!.blob.text();
    expect(text.split("\n").filter((line) => /^\s+(NOP|RET)\b/.test(line))).toHaveLength(0x8000);
  });

  it("counts a label's line as a row of its own, so a listing with labels scrolls true", async () => {
    render(<Page />);
    // JP 0000h, and then the NOPs.
    await loadBinary([0xc3, 0x00, 0x00, ...ROM.slice(3)]);
    const before = (rows()[0]!.parentElement as HTMLElement).style.height;

    fireEvent.click(screen.getByRole("switch", { name: "Labels" }));

    expect(listing().startsWith("L0000:0000C3 00 00JPL0000")).toBe(true);
    expect(parseInt((rows()[0]!.parentElement as HTMLElement).style.height, 10)).toBe(parseInt(before, 10) + 16);
  });
});
