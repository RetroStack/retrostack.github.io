/**
 * The ROM export wizard's layout mode selector: the text each mode is offered
 * with, which modes a selection of ROMs can take, and choosing one.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { createMockRomEntry } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { LayoutMode } from "@/tools/character-editor/lib/export/multiTypes";
import { ModeSelector } from "../ModeSelector";

/** What the wizard says of each mode: beside its name, and in the explanation shown on hover. */
const TEXT: Record<LayoutMode, { name: string; short: string; long: string; useCase: string }> = {
  pack: {
    name: "Pack",
    short: "Sequential concatenation",
    long: "ROMs are placed one after another with no padding or gaps. The total size equals the sum of all ROM sizes.",
    useCase: "Use when you need a simple combined ROM without specific addressing requirements.",
  },
  slot: {
    name: "Slot",
    short: "Fixed-size slots with addressing",
    long: "Each ROM occupies a fixed-size slot. Smaller ROMs are padded with filler bytes. Supports address-based ROM selection via LSB/MSB bit ordering.",
    useCase: "Use for hardware that selects ROMs via address lines (e.g., multi-game cartridges).",
  },
  "page-aligned": {
    name: "Page-Aligned",
    short: "Align to page boundaries",
    long: "Each ROM is padded to align to the next page boundary. Unlike Slot mode, ROMs can span multiple pages.",
    useCase: "Use when hardware requires page-aligned data but ROMs may be larger than a single page.",
  },
  banked: {
    name: "Banked",
    short: "Bank-switched ROMs",
    long: "Creates a banked ROM image with optional header containing bank information. Each ROM occupies one bank of fixed size.",
    useCase: "Use for bank-switched systems that need metadata about the bank structure.",
  },
  interleaved: {
    name: "Interleaved",
    short: "Alternate bytes between ROMs",
    long: "Bytes (or words/dwords) from each ROM are interleaved in sequence. Useful for systems with parallel ROM chips.",
    useCase: "Use when replacing a single wide ROM with multiple narrow ROMs (e.g., 16-bit data split across two 8-bit ROMs).",
  },
  mirrored: {
    name: "Mirrored",
    short: "Repeat ROM to fill size",
    long: "A single ROM is repeated multiple times to fill a target size. The target size is typically a power of 2.",
    useCase: "Use to fill unused address space with copies of a smaller ROM for address decoding compatibility.",
  },
  split: {
    name: "Split",
    short: "Separate high/low bytes",
    long: "Splits word-sized data into separate sections. For 16-bit: creates high-byte and low-byte sections. For 32-bit: creates four byte sections.",
    useCase: "Use when programming separate ROM chips for high and low bytes of a word-addressed system.",
  },
};
const MODES = Object.keys(TEXT) as LayoutMode[];

const roms = (count: number) => Array.from({ length: count }, (_, i) => createMockRomEntry(`rom-${i}`, `ROM ${i}`, 4));
/** Interleaving needs two ROMs; mirroring and splitting take exactly one. */
const romsThatAllow = (mode: LayoutMode) => roms(mode === "interleaved" ? 2 : 1);

function show(mode: LayoutMode, romCount = 1) {
  const onModeChange = jest.fn();
  render(<ModeSelector mode={mode} onModeChange={onModeChange} roms={romCount === 1 ? romsThatAllow(mode) : roms(romCount)} />);
  return onModeChange;
}
const trigger = () => screen.getByRole("button", { name: "Layout mode" });
const open = () => fireEvent.click(trigger());
/** An option's words, without the letters drawn in its diagram. */
const wordsOf = (item: HTMLElement) => {
  const copy = item.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("svg").forEach((diagram) => diagram.remove());
  return copy.textContent ?? "";
};
const option = (mode: LayoutMode) => screen.getAllByRole("option").find((item) => wordsOf(item).startsWith(TEXT[mode].name))!;

describe("the chosen mode", () => {
  it.each(MODES)("%s is shown by its name and its one line", (mode) => {
    show(mode);

    expect(trigger()).toHaveTextContent(TEXT[mode].name);
    expect(trigger()).toHaveTextContent(TEXT[mode].short);
    // Once in the button, once under it.
    expect(screen.getAllByText(TEXT[mode].short)).toHaveLength(2);
  });

  it("is marked among the options", () => {
    show("banked");
    open();

    expect(screen.getAllByRole("option").filter((item) => item.getAttribute("aria-selected") === "true")).toEqual([option("banked")]);
  });
});

describe("the modes on offer", () => {
  it("are all seven, arrangements before transforms, each with its one line", () => {
    show("pack");
    open();

    expect(screen.getByText("Arrangement Modes")).toBeInTheDocument();
    expect(screen.getByText("Transform Modes")).toBeInTheDocument();
    // One ROM: every mode but interleaving can take it.
    expect(screen.getAllByRole("option").map(wordsOf)).toEqual([
      "PackSequential concatenation",
      "SlotFixed-size slots with addressing",
      "Page-AlignedAlign to page boundaries",
      "BankedBank-switched ROMs",
      "InterleavedRequires 2+ ROMs",
      "MirroredRepeat ROM to fill size",
      "SplitSeparate high/low bytes",
    ]);
  });

  it("say why they cannot be chosen for this many ROMs, in place of their line", () => {
    show("pack", 2);
    open();

    expect(option("interleaved")).toHaveTextContent(TEXT.interleaved.short);
    expect(option("mirrored")).toHaveTextContent("Requires exactly 1 ROM");
    expect(option("split")).toHaveTextContent("Requires exactly 1 ROM");
    expect(option("mirrored")).toBeDisabled();
  });

  describe("explained on hover", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });
    afterEach(() => {
      jest.useRealTimers();
    });

    it.each(MODES)("%s: what it does, and when to use it", (mode) => {
      show(mode);
      open();

      fireEvent.mouseEnter(option(mode));
      act(() => {
        jest.advanceTimersByTime(300);
      });

      const explanation = screen.getByRole("tooltip");
      expect(explanation).toHaveTextContent(TEXT[mode].name);
      expect(explanation).toHaveTextContent(TEXT[mode].long);
      expect(explanation).toHaveTextContent(`Use case: ${TEXT[mode].useCase}`);
      // The large diagram of the layout comes with it.
      expect(explanation.querySelector("svg")).not.toBeNull();
    });
  });
});

describe("choosing a mode", () => {
  it("reports the mode and closes the list", () => {
    const onModeChange = show("pack");
    open();

    fireEvent.click(option("slot"));

    expect(onModeChange).toHaveBeenCalledWith("slot");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("does nothing for a mode this many ROMs cannot take", () => {
    const onModeChange = show("pack");
    open();

    fireEvent.click(option("interleaved"));

    expect(onModeChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole("option")).toHaveLength(7);
  });
});

/*
 * The button said it opens a list, and what it opened was not one: seven
 * buttons with the role of an option and no list around them, so a screen
 * reader gave no place among them. No arrow moved over them, the focus was
 * not given back when the list closed, and what each mode does was said only
 * to a mouse that hovered.
 */
describe("the list, from the keyboard", () => {
  const list = () => screen.getByRole("listbox", { name: "Layout Mode" });
  const active = () => document.getElementById(list().getAttribute("aria-activedescendant") ?? "");
  const press = (key: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key });

  it("is a list named by its heading, with its modes in their two named groups", () => {
    show("pack");
    open();

    expect(trigger()).toHaveAttribute("aria-controls", list().id);
    expect(within(list()).getAllByRole("option")).toHaveLength(7);
    expect(within(screen.getByRole("group", { name: "Arrangement Modes" })).getAllByRole("option")).toHaveLength(4);
    expect(within(screen.getByRole("group", { name: "Transform Modes" })).getAllByRole("option")).toHaveLength(3);
  });

  it("takes the focus when it opens, on the mode that is chosen", () => {
    show("banked");
    open();

    expect(list()).toHaveFocus();
    expect(active()).toBe(option("banked"));
    // The options are reached by the arrows, and are no Tab stops of their own.
    expect(screen.getAllByRole("option").map((item) => item.tabIndex)).toEqual(Array(7).fill(-1));
  });

  it("moves over the modes that can be chosen with the arrows, Home and End, and passes over one that cannot", () => {
    // One ROM: interleaving cannot be chosen.
    show("page-aligned");
    open();

    press("ArrowDown");
    expect(active()).toBe(option("banked"));
    press("ArrowDown");
    expect(active()).toBe(option("mirrored"));
    press("End");
    expect(active()).toBe(option("split"));
    press("ArrowDown");
    expect(active()).toBe(option("split"));
    press("ArrowUp");
    press("ArrowUp");
    expect(active()).toBe(option("banked"));
    press("Home");
    expect(active()).toBe(option("pack"));
    press("ArrowUp");
    expect(active()).toBe(option("pack"));
  });

  it("chooses the mode the keyboard is on with Enter, closes, and gives the focus back to its button", () => {
    const onModeChange = show("pack");
    open();

    press("ArrowDown");
    press("Enter");

    expect(onModeChange).toHaveBeenCalledWith("slot");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it("closes on Escape with nothing chosen, the focus back on its button, and keeps the key from a dialog around it", () => {
    const onModeChange = jest.fn();
    const outer = jest.fn();
    render(
      // A dialog's own key handler, around the list.
      <div onKeyDown={outer}>
        <ModeSelector mode="pack" onModeChange={onModeChange} roms={roms(1)} />
      </div>,
    );
    open();

    press("ArrowDown");
    press("Escape");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(onModeChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
    expect(outer).not.toHaveBeenCalled();
  });

  it("closes when Tab leaves it, and leaves the key to the page", () => {
    show("pack");
    open();

    expect(press("Tab")).toBe(true);
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it.each(MODES)("says what %s does and when to use it, as its description", (mode) => {
    show(mode);
    open();

    expect(option(mode)).toHaveAccessibleDescription(`${TEXT[mode].long} Use case: ${TEXT[mode].useCase}`);
  });

  it("describes a mode that cannot be chosen by nothing more than its own line, which says why", () => {
    show("pack");
    open();

    expect(option("interleaved")).toHaveAccessibleDescription("");
    expect(option("interleaved")).toHaveAttribute("aria-disabled", "true");
  });
});
