/*
 * The tour's pictures were chosen by a step's place in it, from a list kept
 * in the tour itself. Each step names its own now; these are the ones the
 * list gave them, so the Character ROM Editor's tour looks as it did.
 */
import { CHARACTER_EDITOR_ONBOARDING_STEPS } from "../steps";

it("gives each step of the Character ROM Editor's tour the picture it had", () => {
  expect(CHARACTER_EDITOR_ONBOARDING_STEPS.map((entry) => [entry.id, entry.icon])).toEqual([
    ["welcome", "monitor"],
    ["library", "library"],
    ["import", "upload"],
    ["editor", "edit"],
    ["navigation", "navigate"],
    ["transforms", "transform"],
    ["overlays", "layers"],
    ["multiselect", "select"],
    ["saving", "save"],
    ["export", "export"],
    ["crt", "screen"],
    ["help", "help"],
    ["done", "done"],
  ]);
});
