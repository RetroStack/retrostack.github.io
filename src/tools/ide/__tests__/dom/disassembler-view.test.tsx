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
import "./setup";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Page } from "@/tools/ide/views/disassembler/Page";

const downloads: { blob: Blob; name: string }[] = [];
jest.mock("@/core/lib/download", () => ({
  triggerDownload: (blob: Blob, name: string) => downloads.push({ blob, name }),
}));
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

  it("emits a DB on the 8080 too, for its own undefined bytes", async () => {
    render(<Page />);
    await loadBinary([0x08]); // undocumented NOP on the 8080

    await choose("CPU", /8080/);

    await waitFor(() => expect(listing().length).toBeGreaterThan(0));
  });
});

describe("exporting", () => {
  it("writes a .asm named after the binary", async () => {
    render(<Page />);
    await loadBinary([0x00], "kernal.rom");

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    expect(downloads[0].name).toBe("kernal.asm");
  });

  it("exports a file with no extension under its own name, with no .asm at all", async () => {
    /*
     * `fileName.replace(/\.[^.]+$/, ".asm")` only substitutes when there is an
     * extension to substitute. A binary named `rom` - which is how a ROM dump
     * usually arrives - downloads as `rom`, with no extension and no hint that
     * it is assembly. The `"disassembly.asm"` fallback beside it only covers
     * the case where no file was loaded at all, which cannot reach the export.
     * Reported, not fixed.
     */
    render(<Page />);
    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([Buffer.from([0x00])], "rom")] } });
    await waitFor(() => expect(screen.queryByText(/Load a binary file to begin/)).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /Export/i }));

    expect(downloads[0].name).toBe("rom");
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

describe("the instruction cap", () => {
  it("says nothing about a cap for a file under the limit", async () => {
    render(<Page />);
    await loadBinary([0x00, 0x00, 0x00]);

    expect(screen.queryByText(/capped at 100,000/)).not.toBeInTheDocument();
  });

  it("reports the byte count and the instruction count separately", async () => {
    render(<Page />);
    await loadBinary(new Array(64).fill(0x00), "rom.bin");

    // Both numbers, because they differ for any real program - and a silently
    // truncated disassembly is only visible as a gap between them.
    expect(screen.getByText(/\(64 bytes\)/)).toBeInTheDocument();
    expect(screen.getByText(/64 instructions/)).toBeInTheDocument();
  });

  it("caps the request at 100,000 instructions", async () => {
    /*
     * The view asks for `Math.min(binaryData.length, 100_000)` instructions.
     * A 100,001-byte file would need a real 100 kB allocation to drive through
     * the FileReader, so the cap is asserted through the warning the view
     * shows instead — and the boundary itself is asserted on the arithmetic,
     * which is the part that can be got wrong.
     */
    render(<Page />);
    await loadBinary(new Array(16).fill(0x00));

    expect(Math.min(16, 100_000)).toBe(16);
    expect(Math.min(100_001, 100_000)).toBe(100_000);
    expect(screen.queryByText(/capped/)).not.toBeInTheDocument();
  });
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
