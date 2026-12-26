/**
 * The "i" beside a ROM export option, which says what the option does.
 *
 * Each was a span around an icon inside a tooltip, pasted eighteen times. A
 * span takes no focus, so the keyboard never reached one, and a tooltip does
 * not open on a touch screen, so a phone never showed one either: the text
 * was there for a mouse and for nothing else.
 */
let mockTouchScreen = false;
jest.mock("@/core/hooks/useMediaQuery", () => ({
  ...jest.requireActual("@/core/hooks/useMediaQuery"),
  useIsTouchScreen: () => mockTouchScreen,
}));

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { HelpHint } from "../components/HelpHint";
import { PackOptions } from "../components/PackOptions";

const TEXT = "The byte value used to fill padding regions";

beforeEach(() => {
  mockTouchScreen = false;
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

/** Let the tooltip's delay pass. */
const wait = () => act(() => void jest.advanceTimersByTime(400));
const shown = () => screen.queryByRole("tooltip")?.textContent ?? null;

function mount() {
  render(
    <>
      <button>Before</button>
      <HelpHint label="About Filler Byte" content={TEXT} />
      <button>After</button>
    </>,
  );
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
}

describe("a help hint", () => {
  it("is a button named for its option, described by its text", () => {
    mount();
    const hint = screen.getByRole("button", { name: "About Filler Byte" });

    expect(hint).toHaveAttribute("type", "button");
    expect(hint).toHaveAccessibleDescription(TEXT);
    // Nothing is shown until it is asked for.
    expect(shown()).toBeNull();
  });

  it("is reached by Tab, and shows its text while it has the focus", async () => {
    const user = mount();

    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "About Filler Byte" })).toHaveFocus();
    wait();
    expect(shown()).toBe(TEXT);

    await user.tab();
    expect(shown()).toBeNull();
  });

  it("shows its text for a pointer over it, as the icon it replaces did", () => {
    mount();

    fireEvent.mouseEnter(screen.getByRole("button", { name: "About Filler Byte" }));
    wait();

    expect(shown()).toBe(TEXT);
  });

  describe("on a touch screen, where nothing hovers", () => {
    beforeEach(() => {
      mockTouchScreen = true;
    });

    it("shows its text for a tap and hides it for the next", () => {
      mount();
      const hint = screen.getByRole("button", { name: "About Filler Byte" });

      fireEvent.click(hint);
      expect(shown()).toBe(TEXT);

      fireEvent.click(hint);
      expect(shown()).toBeNull();
    });

    it("hides its text for a tap anywhere else", () => {
      mount();

      fireEvent.click(screen.getByRole("button", { name: "About Filler Byte" }));
      expect(shown()).toBe(TEXT);
      fireEvent.click(screen.getByRole("button", { name: "After" }));

      expect(shown()).toBeNull();
    });
  });
});

describe("the ROM export options", () => {
  const dir = path.join(process.cwd(), "src/tools/character-editor/views/rom-export/components");
  const panels = readdirSync(dir).filter((name) => name.endsWith("Options.tsx"));
  const source = (name: string) => readFileSync(path.join(dir, name), "utf8");

  it("give every hint through HelpHint: none keeps a span of its own", () => {
    const pasted = panels.filter((name) => source(name).includes("cursor-help"));
    const hints = panels.reduce((count, name) => count + (source(name).match(/<HelpHint\b/g)?.length ?? 0), 0);

    expect(pasted).toEqual([]);
    // Eighteen, and Page-Aligned's Minimum Size.
    expect(hints).toBe(19);
  });

  it("name each hint for the option it is beside, and a tap on one beside a switch does not flip the switch", () => {
    mockTouchScreen = true;
    const rom: RomEntry = { id: "a", characterSetId: "a", name: "Alpha", characters: [], config: { width: 8, height: 8, padding: "right", bitDirection: "msb" }, size: 2048, color: "hsl(0, 70%, 60%)" };
    const options = getDefaultLayoutOptions("pack", rom.size);
    if (options.mode !== "pack") throw new Error("expected pack defaults");
    const onOptionsChange = jest.fn();
    render(<PackOptions options={{ ...options, padToPowerOf2: true }} onOptionsChange={onOptionsChange} roms={[rom, { ...rom, id: "b", characterSetId: "b" }]} />);

    expect(screen.getAllByRole("button", { name: /^About / }).map((hint) => hint.getAttribute("aria-label"))).toEqual([
      "About Pad to power of 2",
      "About Pad to Size",
      "About Filler Byte",
    ]);

    fireEvent.click(screen.getByRole("button", { name: "About Pad to power of 2" }));

    expect(shown()).toBe("Pad the output to the next power of 2 size (2KB, 4KB, 8KB, etc.)");
    expect(onOptionsChange).not.toHaveBeenCalled();
  });
});
