/**
 * The ROM export wizard's choices: which one is chosen.
 *
 * In every options panel a pair of buttons showed its choice by a border's
 * color alone, and so did the ROMs ticked in the Add ROMs dialog and the
 * reference sheet's background swatches, which had a tooltip for a name.
 */
jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

let searchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useSearchParams: () => searchParams,
  usePathname: () => "/tools/character-rom-editor/export",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

import { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { resetLibraryStorage, storeSet } from "@/tools/character-editor/lib/__tests__/libraryStorage";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { getDefaultLayoutOptions, type BankedLayoutOptions, type SlotLayoutOptions, type SplitLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import { BankedOptions } from "../components/BankedOptions";
import { SlotOptions } from "../components/SlotOptions";
import { SplitOptions } from "../components/SplitOptions";
import { Page } from "../Page";

jest.setTimeout(30_000);

beforeEach(() => {
  installCanvas2D();
  resetLibraryStorage();
  window.history.replaceState(null, "", "/tools/character-rom-editor/export");
});
afterEach(uninstallCanvas2D);

/** The buttons of a named group, and the ones among them that say they are chosen. */
function choices(name: string) {
  const buttons = () => within(screen.getByRole("group", { name })).getAllByRole("button");
  const label = (button: HTMLElement) => button.getAttribute("aria-label") ?? button.textContent ?? "";
  return {
    chosen: () => buttons().filter((button) => button.getAttribute("aria-pressed") === "true").map(label),
    allSay: () => buttons().every((button) => button.hasAttribute("aria-pressed")),
    press: (text: string | RegExp) => fireEvent.click(buttons().find((button) => (typeof text === "string" ? label(button) === text : text.test(label(button))))!),
  };
}

/** A panel's options, kept as its wizard keeps them. */
function Held<T>({ start, children }: { start: T; children: (options: T, change: (options: T) => void) => React.ReactNode }) {
  const [options, setOptions] = useState(start);
  return <>{children(options, setOptions)}</>;
}

describe("a binary's layout options", () => {
  it("says which way a slot layout addresses, and follows a press", () => {
    render(<Held start={getDefaultLayoutOptions("slot") as SlotLayoutOptions}>{(options, change) => <SlotOptions options={options} onOptionsChange={change} roms={[]} />}</Held>);
    const direction = choices("Addressing Direction");

    expect(direction.chosen()).toHaveLength(1);

    direction.press(/LSB/);
    expect(direction.chosen()).toEqual([expect.stringMatching(/LSB/)]);
    direction.press(/MSB/);
    expect(direction.chosen()).toEqual([expect.stringMatching(/MSB/)]);
  });

  it("says how a banked layout orders its banks", () => {
    render(<Held start={getDefaultLayoutOptions("banked") as BankedLayoutOptions}>{(options, change) => <BankedOptions options={options} onOptionsChange={change} roms={[]} />}</Held>);
    const ordering = choices("Bank Ordering");

    expect(ordering.chosen()).toHaveLength(1);
    ordering.press(/MSB/);
    expect(ordering.chosen()).toEqual([expect.stringMatching(/MSB/)]);
  });

  it("says a split's section order, and that an odd size is truncated until Pad is chosen", () => {
    // Three bytes do not make whole words: the panel asks what to do with the odd one.
    const odd3: RomEntry = { id: "a", characterSetId: "a", name: "Alpha", characters: [], config: { width: 8, height: 8, padding: "right", bitDirection: "msb" }, size: 3, color: "hsl(0, 70%, 60%)" };
    render(<Held start={getDefaultLayoutOptions("split", 3) as SplitLayoutOptions}>{(options, change) => <SplitOptions options={options} onOptionsChange={change} roms={[odd3]} />}</Held>);

    const order = choices("Section Order");
    expect(order.chosen()).toHaveLength(1);
    const first = order.chosen()[0];
    order.press(/Low/);
    order.press(/High/);
    expect(order.chosen()).toEqual([expect.stringMatching(/High/)]);
    expect(first).toBeTruthy();

    const odd = choices("Odd Size Handling");
    expect(odd.chosen()).toEqual(["Truncate"]);
    odd.press("Pad");
    expect(odd.chosen()).toEqual(["Pad"]);
  });
});

describe("the format panels", () => {
  async function openOptions(format: string) {
    storeSet(createMockCharacterSet({ metadata: { id: "a", name: "Alpha" }, characterCount: 4 }));
    storeSet(createMockCharacterSet({ metadata: { id: "b", name: "Beta" }, characterCount: 4 }));
    searchParams = new URLSearchParams(`ids=a,b&format=${format}&step=3`);
    render(<Page />);
    await waitFor(() => expect(screen.queryByText("Loading ROMs...")).not.toBeInTheDocument());
  }

  it("says which language source code is written in, and how several ROMs go out", async () => {
    await openOptions("source-code");
    const language = choices("Output Language");
    const output = choices("Multi-ROM Output");

    expect(language.chosen()).toEqual([expect.stringContaining("C/C++ Header")]);
    expect(output.chosen()).toHaveLength(1);

    language.press(/Assembly/);
    output.press(/Separate Files/);

    expect(language.chosen()).toEqual([expect.stringContaining("Assembly")]);
    expect(output.chosen()).toEqual([expect.stringContaining("Separate Files")]);
  });

  it("says how several ROMs go out as PNG", async () => {
    await openOptions("png");
    const output = choices("Multi-ROM Output");

    expect(output.chosen()).toHaveLength(1);
    expect(output.allSay()).toBe(true);
  });

  it("says a reference sheet's format, its layout and its background, each swatch by name", async () => {
    await openOptions("reference-sheet");

    const format = choices("Output Format");
    expect(format.chosen()).toEqual([expect.stringContaining("PNG Image")]);
    format.press(/PDF/);
    expect(format.chosen()).toEqual([expect.stringContaining("PDF")]);

    const layout = choices("Sheet layout");
    expect(layout.chosen()).toHaveLength(1);
    layout.press("Table Layout");
    expect(layout.chosen()).toEqual(["Table Layout"]);

    const swatches = within(screen.getByRole("group", { name: "Sheet Background" })).getAllByRole("button");
    expect(swatches.slice(0, 6).map((swatch) => swatch.getAttribute("aria-label"))).toEqual(["GitHub", "Dark", "VS Code", "One Dark", "Gray", "White"]);
    fireEvent.click(swatches[5]);
    expect(swatches.slice(0, 6).map((swatch) => swatch.getAttribute("aria-pressed"))).toEqual(["false", "false", "false", "false", "false", "true"]);
  });
});

describe("Add ROMs", () => {
  it("says which of the library's sets are ticked", async () => {
    storeSet(createMockCharacterSet({ metadata: { id: "a", name: "Alpha" }, characterCount: 4 }));
    storeSet(createMockCharacterSet({ metadata: { id: "b", name: "Beta" }, characterCount: 4 }));
    searchParams = new URLSearchParams("ids=a");
    render(<Page />);
    await waitFor(() => expect(screen.queryByText("Loading ROMs...")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /Add More/ }));
    const dialog = within(await screen.findByRole("dialog", { name: "Add ROMs from library" }));
    const beta = dialog.getByText("Beta").closest("button")!;
    expect(beta).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(beta);

    expect(beta).toHaveAttribute("aria-pressed", "true");
  });
});
