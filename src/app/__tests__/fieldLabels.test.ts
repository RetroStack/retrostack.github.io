/**
 * Every label on the site names a field.
 *
 * 156 did not: text written beside a field and tied to none,
 * through the Character and Binary ROM Editors' import and export pages, the
 * dialogs, the Assembly IDE's memory editor and the Logic Simulator's export.
 * A click on such a label does nothing, and a screen reader comes to the
 * field with no name. A heading over a group of fields or buttons, or over a
 * list that has a name of its own, is not a label.
 *
 * The check reads the source (`looseLabels`), so a page that is hard to stand
 * up in a test is held to it as well.
 */
import { looseLabels } from "@/core/lib/__tests__/looseLabels";

it("has no label that names no field, nor one that presses its field twice", () => {
  expect(looseLabels("src")).toEqual([]);
});
