/**
 * The filler byte offered by the ROM export's layout panels.
 *
 * Pack listed $00 twice, as "Zero" and as "Z80 NOP". The dropdown keys its
 * rows by value, so React was given two rows with one key, both lit up as the
 * selected one, and the three panels with a list of their own had drifted
 * from the four that shared one.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FILLER_BYTE_PRESETS, type RomEntry } from "@/tools/character-editor/lib/exports/multi";
import { getDefaultLayoutOptions } from "@/tools/character-editor/lib/exports/multiTypes";
import { PackOptions } from "../components/PackOptions";

const rom: RomEntry = {
  id: "a",
  characterSetId: "a",
  name: "Alpha",
  characters: [],
  config: { width: 8, height: 8, padding: "right", bitDirection: "msb" },
  size: 2048,
  color: "hsl(0, 70%, 60%)",
};

describe("the filler byte presets", () => {
  it("have one entry for each byte", () => {
    const values = FILLER_BYTE_PRESETS.map((preset) => preset.value);

    expect(new Set(values).size).toBe(values.length);
    expect(values).toEqual([0x00, 0xff, 0xea]);
  });

  it("say of $00 both things it is used as", () => {
    expect(FILLER_BYTE_PRESETS[0].label).toBe("$00 (Zero / Z80 NOP)");
  });

  it("are the one list: no layout panel keeps a list of its own", () => {
    const dir = path.join(process.cwd(), "src/tools/character-editor/views/rom-export/components");
    const own = readdirSync(dir)
      .filter((name) => name.endsWith("Options.tsx"))
      .filter((name) => /const FILLER_BYTE_PRESETS\b/.test(readFileSync(path.join(dir, name), "utf8")));

    expect(own).toEqual([]);
  });
});

describe("Pack's filler dropdown", () => {
  it("lists each filler once, with one of them selected, and gives React no duplicate key", async () => {
    const complaints = jest.spyOn(console, "error").mockImplementation(() => {});
    const options = getDefaultLayoutOptions("pack", rom.size);
    if (options.mode !== "pack") throw new Error("expected pack defaults");
    const user = userEvent.setup();
    // Padding is what makes a filler byte matter, and what shows its dropdown.
    const roms = ["a", "b", "c"].map((id) => ({ ...rom, id, characterSetId: id }));
    render(<PackOptions options={{ ...options, padToPowerOf2: true }} onOptionsChange={jest.fn()} roms={roms} />);

    // The dropdown, by its own name: the hint beside it is "About Filler Byte".
    await user.click(screen.getByRole("button", { name: /^filler byte/i }));
    const rows = within(screen.getByRole("listbox")).getAllByRole("option");

    // In the dropdown's own order, which is by label.
    expect(rows.map((row) => row.textContent)).toEqual(["$00 (Zero / Z80 NOP)", "$EA (6502 NOP)", "$FF (Erased)"]);
    expect(rows.filter((row) => row.getAttribute("aria-selected") === "true")).toHaveLength(1);
    expect(complaints.mock.calls.filter(([message]) => String(message).includes("same key"))).toEqual([]);
    complaints.mockRestore();
  });
});
