/**
 * What the Binary ROM Editor's tips and its tour say.
 *
 * Both were written ahead of the editor and described things it does not do: an
 * ASCII editing mode, a bytes-per-row setting, checksums of a selection, a
 * comparison with a snapshot, recovery after a crash. A tip that describes a
 * feature is a promise; these are held to what the page offers.
 */
import { DEFAULT_SHORTCUTS } from "@/tools/binary-editor/hooks/useKeyboardShortcuts";
import { BINARY_EDITOR_ONBOARDING_STEPS } from "@/tools/binary-editor/lib/onboarding/steps";
import { TIPS_CATEGORIES } from "@/tools/binary-editor/lib/tips/content";

const tips = TIPS_CATEGORIES.flatMap((category) => category.tips);
const tip = (id: string) => tips.find((entry) => entry.id === id)!;
const step = (id: string) => BINARY_EDITOR_ONBOARDING_STEPS.find((entry) => entry.id === id)!;
const everything = [...tips.map((entry) => entry.description), ...BINARY_EDITOR_ONBOARDING_STEPS.map((entry) => entry.description)].join("\n");

describe("the tips and the tour", () => {
  it.each([
    ["an ASCII editing mode", /editing in hex or ASCII mode/i],
    ["a setting for the bytes in a row", /adjust the number of bytes per row|customizable columns/i],
    ["checksums of a selection", /selected region|region to calculate/i],
    ["an EOF record option", /EOF record/i],
    ["a comparison with a snapshot", /compare the current state with a snapshot/i],
    ["recovery after the browser closes", /recover from the last auto-save/i],
    ["a comparison view the pages do not link to", /side-by-side diff/i],
    ["timestamps in the history slider", /with timestamps/i],
    ["a star to pin with", /star icon/i],
    ["detection that runs by itself", /automatically detects character ROM/i],
    ["editing at a single click", /click any byte to edit it directly/i],
  ])("do not promise %s", (_what, promise) => {
    expect(everything).not.toMatch(promise);
  });

  it("say where Home and End go: the row, and with Ctrl the file", () => {
    // Written with Ctrl: the overlay shows a Mac its own key, so the tip no longer says it in an aside.
    expect(tip("home-end").description).toBe(
      "Press Home or End to jump to the first or last byte of the row. With Ctrl they jump to the first or last byte of the file.",
    );
    expect(step("navigation").description).toContain("Ctrl+Home");
  });

  it("say where the checksums are", () => {
    expect(tip("auto-checksums").description).toContain("File Info panel");
    expect(tip("compare-checksums").description).toContain("File Info panel");
    expect(step("checksums").description).toContain("File Info panel");
  });

  it("say how a byte is edited, and how Open File reads a HEX file", () => {
    expect(step("hex-view").description).toContain("Double-click a byte, or press Enter");
    expect(step("open-import").description).toContain("Intel HEX and S-record files open as the bytes they describe");
  });

  it("name only keys the editor binds", () => {
    // Every Ctrl chord a tip gives as its shortcut is in the shortcut table.
    const bound = new Set(DEFAULT_SHORTCUTS.filter((entry) => entry.ctrl && !entry.shift && !entry.alt).map((entry) => entry.key.replace(/^Key/, "")));
    const named = tips.flatMap((entry) => [...(entry.shortcut ?? "").matchAll(/Ctrl\+([A-Z])\b/g)].map((match) => match[1]!));

    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((key) => !bound.has(key))).toEqual([]);
  });
});
