/**
 * Every label in the Character ROM Editor names a field.
 *
 * 114 were text beside a field and tied to none: the import pages' sizes
 * and ranges, the export panels' options, the dialogs' fields. A heading
 * over a row of buttons or a preview was a label too, and a label around a
 * help button was that button's and not the option's.
 */
import { looseLabels } from "@/core/lib/__tests__/looseLabels";

it("has no label that names no field", () => {
  expect(looseLabels("src/tools/character-editor")).toEqual([]);
});
