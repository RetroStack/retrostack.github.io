/**
 * The memory map in the machine's configuration.
 *
 * It is a strip of colored blocks, one a region. The ROM block had no color:
 * its class named two opacities, which is no class. And colors were all the
 * strip said: a block too narrow for its label was a tint with a tooltip, and
 * nothing told a screen reader there was a map at all.
 */
import "@/tools/ide/testing/dom-setup";
import { render, screen, within } from "@testing-library/react";
import ConfigPanel from "@/tools/ide/components/ui/ConfigPanel";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

const config = {
  id: "test-machine",
  components: [],
  roms: [],
  memoryRegions: [
    { label: "ROM", start: "0x0000", size: "0x3000", type: "rom" },
    { label: "Keyboard", start: "0x3800", size: "0x0400", type: "io" },
    { label: "Video", start: "0x3C00", size: "0x0400", type: "video" },
    { label: "RAM", start: "0x4000", size: "0xC000", type: "ram" },
  ],
} as unknown as MachineConfig;

const mount = () => render(<ConfigPanel config={config} onRomChange={jest.fn()} lowercaseMod={false} onLowercaseModChange={jest.fn()} />);
const map = () => screen.getByRole("img", { name: /^Memory map/ });

describe("the memory map", () => {
  it("colors the ROM block, with a class that is one", () => {
    mount();
    const rom = within(map()).getByTitle(/^ROM: /);

    const backgrounds = rom.className.split(/\s+/).filter((name) => name.startsWith("bg-"));
    expect(backgrounds).toEqual(["bg-retro-cyan/30"]);
  });

  it("gives every kind of region a color of its own", () => {
    mount();
    const background = (title: RegExp) => within(map()).getByTitle(title).className.split(/\s+/).find((name) => name.startsWith("bg-"));

    const colors = [background(/^ROM: /), background(/^Keyboard: /), background(/^Video: /), background(/^RAM: /)];
    expect(new Set(colors).size).toBe(4);
    // Each a class Tailwind makes: a color, and at most one opacity.
    for (const color of colors) expect(color).toMatch(/^bg-[a-z-]+(\/\d+)?$/);
  });

  it("says what it shows to someone who cannot see it: each region and where it is", () => {
    mount();

    // The ranges as a block's own tooltip writes them.
    expect(map()).toHaveAccessibleName("Memory map: ROM 0000-2FFF, Keyboard 3800-3BFF, Video 3C00-3FFF, RAM 4000-FFFF");
    expect(within(map()).getByTitle(/^ROM: /)).toHaveAttribute("title", "ROM: 0000-2FFF (12KB)");
  });

  it("says in words what its colors mean, for the kinds of region this machine has", () => {
    mount();
    const legend = screen.getByRole("list", { name: "Memory map colors" });

    expect(within(legend).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["ROM", "RAM", "Video", "I/O"]);
  });

  it("leaves a kind this machine has none of out of the legend", () => {
    render(
      <ConfigPanel
        config={{ ...config, memoryRegions: [{ label: "RAM", start: 0, size: 0x10000, type: "ram" }] } as unknown as MachineConfig}
        onRomChange={jest.fn()}
        lowercaseMod={false}
        onLowercaseModChange={jest.fn()}
      />,
    );

    expect(within(screen.getByRole("list", { name: "Memory map colors" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["RAM"]);
  });
});
