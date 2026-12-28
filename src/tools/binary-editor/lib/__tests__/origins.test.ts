/**
 * Where a document came from, in one set of words.
 *
 * A card said "Char ROM" and "Shared", the library's filter "Character ROM"
 * and "Shared Link", and the editor's File Info the stored value itself:
 * "character-editor".
 */
import { ORIGIN_LABELS, originLabel } from "../origins";
import type { DocumentOrigin } from "../types";

it("names every origin a document can have", () => {
  const every: Record<DocumentOrigin, string> = { uploaded: "Uploaded", created: "Created", "character-editor": "Character ROM", shared: "Shared Link" };

  expect(ORIGIN_LABELS).toEqual(every);
});

it("shows an origin it does not know as it is stored, rather than nothing", () => {
  expect(originLabel("character-editor")).toBe("Character ROM");
  expect(originLabel("somewhere-new")).toBe("somewhere-new");
});
