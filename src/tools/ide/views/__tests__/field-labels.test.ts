/**
 * Every label in the Assembly IDE names a field.
 *
 * Six were text beside a field and tied to none: the memory editor's six
 * formats (one label in a loop), and the headings beside the disk format,
 * track count, ROM and source encoding lists, which are named already.
 */
import { looseLabels } from "@/core/lib/__tests__/looseLabels";

it("has no label that names no field", () => {
  expect(looseLabels("src/tools/ide")).toEqual([]);
});
