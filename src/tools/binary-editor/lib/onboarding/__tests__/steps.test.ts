/*
 * The tour was rewritten against what the editor did, and two things it had
 * promised were taken out until they were true: comparing two files, which
 * nothing led to, and the checksums of a selected region, whose dialog was
 * rendered nowhere. Both are there now, and the tour says so again.
 */
import { BINARY_EDITOR_ONBOARDING_STEPS } from "../steps";

const step = (id: string) => BINARY_EDITOR_ONBOARDING_STEPS.find((entry) => entry.id === id)!;

describe("the Binary ROM Editor's tour", () => {
  it("says that two files can be compared, and where from", () => {
    expect(step("welcome").description).toMatch(/comparison of two files/);
    expect(step("library").description).toMatch(/Compare/);
  });

  // Its pictures were the Character ROM Editor's, taken by position.
  it("has a picture of its own for each step", () => {
    expect(BINARY_EDITOR_ONBOARDING_STEPS.map((entry) => [entry.id, entry.icon])).toEqual([
      ["welcome", "monitor"],
      ["library", "library"],
      ["open-import", "upload"],
      ["hex-view", "bytes"],
      ["navigation", "navigate"],
      ["selection", "select"],
      ["search", "search"],
      ["data-inspector", "inspect"],
      ["checksums", "verify"],
      ["character-rom", "characters"],
      ["history", "history"],
      ["saving", "save"],
      ["done", "done"],
    ]);
  });

  it("says that a selected region has checksums of its own, and the key for them", () => {
    expect(step("checksums").description).toMatch(/selected/);
    expect(step("checksums").description).toMatch(/Ctrl\+K/);
  });
});
