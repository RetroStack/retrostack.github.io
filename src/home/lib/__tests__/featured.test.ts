/** @jest-environment node */
import { FEATURED_SYSTEMS, FEATURED_TOOLS } from "../featured";
import { NAV_ITEMS } from "@/core/lib/constants";
import { COMPUTER_PAGES } from "@/systems/lib/systemPages";

describe("what the home page features", () => {
  it("sends the TRS-80 card to the page the systems section lists", () => {
    // The address was written out here, in the systems list and in the route's
    // folder name. The card takes it from the list now.
    const card = FEATURED_SYSTEMS.find((system) => system.name === "TRS-80")!;

    expect(card.href).toBe("/systems/computers/trs80-model-i");
    expect(COMPUTER_PAGES.map((page) => page.href)).toContain(card.href);
  });

  // The IDE and the Logic Simulator were held back until they had the site's chrome; they are featured since.
  it("features one system and all five tools, in the order the cards are shown", () => {
    expect(FEATURED_SYSTEMS.map((system) => [system.name, system.href, system.enabled])).toEqual([
      ["TRS-80", "/systems/computers/trs80-model-i", true],
      ["Apple I", "/systems/computers", false],
      ["Sorcerer", "/systems/computers", false],
    ]);
    expect(FEATURED_TOOLS.map((tool) => [tool.name, tool.href, tool.enabled])).toEqual([
      ["Character ROM Editor", "/tools/character-rom-editor", true],
      ["Binary ROM Editor", "/tools/binary-rom-editor", true],
      ["Assembly IDE", "/tools/ide", true],
      ["Logic Simulator", "/tools/logic", true],
      ["Chiptune Studio", "/tools/chiptune-studio", true],
    ]);
  });

  it("features only tools the navigation has", () => {
    const tools = NAV_ITEMS.find((item) => item.label === "Tools")!.children!.map((child) => child.href);

    expect(FEATURED_TOOLS.map((tool) => tool.href).filter((href) => !tools.includes(href))).toEqual([]);
  });
});
