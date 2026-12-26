/*
 * Two of the layouts' options had no control. A base address (four layouts)
 * and a page-aligned image's minimum size were carried by links and could be
 * set by an agent, and no panel offered either.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RomEntry } from "@/tools/character-editor/lib/export/multi";
import { getDefaultLayoutOptions, type BankedLayoutOptions, type MirroredLayoutOptions, type PageAlignedLayoutOptions, type SlotLayoutOptions } from "@/tools/character-editor/lib/export/multiTypes";
import { BankedOptions } from "../components/BankedOptions";
import { MirroredOptions } from "../components/MirroredOptions";
import { PageAlignedOptions } from "../components/PageAlignedOptions";
import { SlotOptions } from "../components/SlotOptions";

const rom: RomEntry = {
  id: "a",
  characterSetId: "a",
  name: "Alpha",
  characters: [],
  config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
  size: 2048,
  color: "hsl(0, 70%, 60%)",
};
const baseAddress = () => screen.getByRole("textbox", { name: "Base address" }) as HTMLInputElement;
const lastOptions = (onOptionsChange: jest.Mock) => onOptionsChange.mock.calls.at(-1)![0];

describe("a layout's base address", () => {
  const panels = [
    ["Slot", (options: object, onOptionsChange: jest.Mock) => <SlotOptions options={{ ...(getDefaultLayoutOptions("slot") as SlotLayoutOptions), ...options }} onOptionsChange={onOptionsChange} roms={[rom]} />],
    ["Page-Aligned", (options: object, onOptionsChange: jest.Mock) => <PageAlignedOptions options={{ ...(getDefaultLayoutOptions("page-aligned") as PageAlignedLayoutOptions), ...options }} onOptionsChange={onOptionsChange} roms={[rom]} />],
    ["Banked", (options: object, onOptionsChange: jest.Mock) => <BankedOptions options={{ ...(getDefaultLayoutOptions("banked") as BankedLayoutOptions), ...options }} onOptionsChange={onOptionsChange} roms={[rom]} />],
    ["Mirrored", (options: object, onOptionsChange: jest.Mock) => <MirroredOptions options={{ ...(getDefaultLayoutOptions("mirrored", rom.size) as MirroredLayoutOptions), ...options }} onOptionsChange={onOptionsChange} roms={[rom]} />],
  ] as const;

  it.each(panels)("can be set in %s, in hex", (_name, panel) => {
    const onOptionsChange = jest.fn();
    render(panel({}, onOptionsChange));
    expect(baseAddress().value).toBe("");

    fireEvent.change(baseAddress(), { target: { value: "c000" } });

    expect(lastOptions(onOptionsChange)).toMatchObject({ baseAddress: 0xc000 });
  });

  it.each(panels)("shows the one %s has, and is none again when cleared", (_name, panel) => {
    const onOptionsChange = jest.fn();
    render(panel({ baseAddress: 0xc000 }, onOptionsChange));
    expect(baseAddress().value).toBe("C000");

    fireEvent.change(baseAddress(), { target: { value: "" } });

    expect(lastOptions(onOptionsChange).baseAddress).toBeUndefined();
  });

  it("takes hex digits only, and no more than an address has", () => {
    const onOptionsChange = jest.fn();
    render(panels[0][1]({}, onOptionsChange));

    fireEvent.change(baseAddress(), { target: { value: "$1F zz 2345678999" } });

    // Eight digits: 32 bits.
    expect(lastOptions(onOptionsChange)).toMatchObject({ baseAddress: 0x1f234567 });
  });

  it("says that it moves the map's addresses and nothing in the file", () => {
    render(panels[0][1]({}, jest.fn()));

    expect(screen.getByRole("button", { name: "About Base Address" })).toHaveAccessibleDescription(
      "Where the image starts in the machine's memory. It moves the addresses the last step's map shows, and no byte of the file.",
    );
  });
});

describe("a page-aligned image's minimum size", () => {
  const aligned = (options: Partial<PageAlignedLayoutOptions> = {}) => ({ ...(getDefaultLayoutOptions("page-aligned") as PageAlignedLayoutOptions), pageSize: 256, ...options });

  it("is offered from the first size larger than the image, with none to begin with", async () => {
    const user = userEvent.setup();
    render(<PageAlignedOptions options={aligned()} onOptionsChange={jest.fn()} roms={[rom]} />);

    await user.click(screen.getByRole("button", { name: /^minimum size/i }));

    const offered = within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent);
    // The ROM is 2 KB, and fills its pages.
    expect(offered.slice(0, 3)).toEqual(["No minimum", "4 KB", "8 KB"]);
    expect(within(screen.getByRole("listbox")).getByRole("option", { name: "No minimum" })).toHaveAttribute("aria-selected", "true");
  });

  it("sets the size chosen, and none again", async () => {
    const user = userEvent.setup();
    const onOptionsChange = jest.fn();
    const view = render(<PageAlignedOptions options={aligned()} onOptionsChange={onOptionsChange} roms={[rom]} />);

    await user.click(screen.getByRole("button", { name: /^minimum size/i }));
    await user.click(screen.getByRole("option", { name: "8 KB" }));
    expect(lastOptions(onOptionsChange)).toMatchObject({ minimumTotalSize: 8192 });

    view.rerender(<PageAlignedOptions options={aligned({ minimumTotalSize: 8192 })} onOptionsChange={onOptionsChange} roms={[rom]} />);
    await user.click(screen.getByRole("button", { name: /^minimum size/i }));
    await user.click(screen.getByRole("option", { name: "No minimum" }));
    expect(lastOptions(onOptionsChange).minimumTotalSize).toBeUndefined();
  });

  it("offers the filler byte once the minimum adds bytes to fill", () => {
    const view = render(<PageAlignedOptions options={aligned()} onOptionsChange={jest.fn()} roms={[rom]} />);
    // 2 KB on 256-byte pages: nothing to fill.
    expect(screen.queryByRole("button", { name: /^filler byte/i })).toBeNull();

    view.rerender(<PageAlignedOptions options={aligned({ minimumTotalSize: 8192 })} onOptionsChange={jest.fn()} roms={[rom]} />);

    expect(screen.getByRole("button", { name: /^filler byte/i })).toBeInTheDocument();
  });

  it("keeps a size a link or an agent gave that the list does not have", async () => {
    const user = userEvent.setup();
    render(<PageAlignedOptions options={aligned({ minimumTotalSize: 5000 })} onOptionsChange={jest.fn()} roms={[rom]} />);

    expect(screen.getByRole("button", { name: /^minimum size/i })).toHaveTextContent("4.9 KB");
    await user.click(screen.getByRole("button", { name: /^minimum size/i }));
    expect(within(screen.getByRole("listbox")).getByRole("option", { name: "4.9 KB" })).toHaveAttribute("aria-selected", "true");
  });
});
