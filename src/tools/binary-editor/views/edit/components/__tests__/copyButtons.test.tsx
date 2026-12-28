/**
 * The small copy buttons beside a checksum or an inspected value.
 *
 * Each showed its green tick on the click, without waiting to hear whether
 * the browser had copied anything: a refused copy looked like a made one.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { FileInfoPanel } from "../FileInfoPanel";
import { DataInspectorPanel } from "../DataInspectorPanel";
import { createEmptyDocument, DEFAULT_DISPLAY_SETTINGS } from "@/tools/binary-editor/lib/types";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";

let written: string[];

function clipboardThat(answer: "copies" | "refuses") {
  written = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        if (answer === "refuses") throw new DOMException("Document is not focused.", "NotAllowedError");
        written.push(text);
      },
    },
  });
}

afterEach(() => Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined }));

const ticked = (button: HTMLElement) => button.querySelector(".text-green-400") !== null;

describe("a checksum's copy button in File Info", () => {
  async function crc32Button() {
    render(<FileInfoPanel document={{ ...createEmptyDocument("kernal"), data: ramp(64) }} />);
    const row = (await screen.findByText("CRC32")).parentElement!;
    return row.querySelector("button")!;
  }

  it("ticks once the checksum is on the clipboard", async () => {
    clipboardThat("copies");
    const button = await crc32Button();

    fireEvent.click(button);

    await waitFor(() => expect(ticked(button)).toBe(true));
    expect(written).toHaveLength(1);
    expect(written[0]).toMatch(/^[0-9A-Fa-f]{8}$/);
  });

  it("does not tick when the browser refuses, and says so", async () => {
    clipboardThat("refuses");
    const button = await crc32Button();

    fireEvent.click(button);

    await waitFor(() => expect(button).toHaveAttribute("title", "The browser refused access to the clipboard."));
    expect(ticked(button)).toBe(false);
  });

  it("copies the whole SHA-256, not the shortened one on show", async () => {
    clipboardThat("copies");
    render(<FileInfoPanel document={{ ...createEmptyDocument("kernal"), data: ramp(64) }} />);
    const row = (await screen.findByText("SHA-256")).parentElement!;

    fireEvent.click(row.querySelector("button")!);

    await waitFor(() => expect(written).toHaveLength(1));
    expect(written[0]).toMatch(/^[0-9a-f]{64}$/i);
  });
});

describe("a value's copy button in the Data Inspector", () => {
  function firstCopyButton() {
    render(<DataInspectorPanel data={ramp(16, 0x41)} selection={null} cursorOffset={0} displaySettings={DEFAULT_DISPLAY_SETTINGS} />);
    return screen.getAllByTitle(/^Copy /)[0];
  }

  it("ticks once the value is on the clipboard", async () => {
    clipboardThat("copies");
    const button = firstCopyButton();

    fireEvent.click(button);

    await waitFor(() => expect(ticked(button)).toBe(true));
    expect(written).toHaveLength(1);
  });

  it("does not tick when the browser refuses, and says so", async () => {
    clipboardThat("refuses");
    const button = firstCopyButton();

    fireEvent.click(button);

    await waitFor(() => expect(button).toHaveAttribute("title", "The browser refused access to the clipboard."));
    expect(ticked(button)).toBe(false);
  });
});

/*
 * The inspector's copy buttons were drawn only while a pointer hovered over
 * their row. Tab reached each of them all the same, and showed nothing; and
 * a touch screen, where nothing hovers, never showed them at all.
 */
describe("a value's copy button, without a pointer over it", () => {
  it("is drawn while it holds the focus, and always where nothing hovers", () => {
    render(<DataInspectorPanel data={ramp(16, 0x41)} selection={null} cursorOffset={0} displaySettings={DEFAULT_DISPLAY_SETTINGS} />);

    const buttons = screen.getAllByTitle(/^Copy /);
    expect(buttons.length).toBeGreaterThan(4);
    for (const button of buttons) {
      expect(button.tagName).toBe("BUTTON");
      expect(button.className).toContain("group-hover:opacity-100");
      expect(button.className).toContain("focus-visible:opacity-100");
      expect(button.className).toContain("[@media(hover:none)]:opacity-100");
    }
  });
});

describe("the dates in File Info", () => {
  it("show when the file was created and last changed, date and time, as the reader's locale writes them", () => {
    const created = Date.UTC(2026, 2, 9, 14, 5, 7);
    const modified = Date.UTC(2026, 10, 21, 8, 30, 0);
    const document = createEmptyDocument("kernal");
    render(<FileInfoPanel document={{ ...document, metadata: { ...document.metadata, createdAt: created, updatedAt: modified }, data: ramp(8) }} />);

    // The row named Created, not the Origin row, whose value for a new document is the same word.
    const row = (label: string) => screen.getAllByText(label).find((found) => found.nextElementSibling?.tagName === "DIV")!.parentElement!;
    expect(row("Created")).toHaveTextContent(new Date(created).toLocaleString());
    expect(row("Modified")).toHaveTextContent(new Date(modified).toLocaleString());
    // Where it came from, in the library's words: it showed the stored value, "created".
    expect(row("Origin")).toHaveTextContent("OriginCreated");
  });
});
