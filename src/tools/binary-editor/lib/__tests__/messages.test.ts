/*
 * The binary editor's own words for a failure. Its pages said "Failed to
 * delete document", "Export failed" and "Failed to save document" whatever
 * had gone wrong, with the reason left in the console.
 */
import { couldNot } from "@/core/lib/storage/storageErrors";
import { BUILT_IN_NOT_DELETED, DETAILS_SAVED } from "../messages";

describe("couldNot", () => {
  it("says what could not be done, and why", () => {
    expect(couldNot("delete the document", new Error("The document is locked."))).toBe("Could not delete the document: The document is locked.");
  });

  it("names a full store and a closed one as what they are, not by the browser's word for them", () => {
    expect(couldNot("save the document", new DOMException("The quota has been exceeded.", "QuotaExceededError"))).toBe("Could not save the document: Browser storage is full.");
    expect(couldNot("save the document", new DOMException("The operation is insecure.", "SecurityError"))).toBe(
      "Could not save the document: Browser storage is unavailable (private mode, or site data is blocked).",
    );
  });

  it("ends after the action when nothing says why", () => {
    expect(couldNot("export")).toBe("Could not export.");
    expect(couldNot("export", new Error(""))).toBe("Could not export.");
  });

  it("gives what was thrown when that was not an Error", () => {
    expect(couldNot("read the file", "nope")).toBe("Could not read the file: nope");
  });
});

describe("the binary editor's fixed sentences", () => {
  it("has one for a document whose details were saved, wherever that was done", () => {
    expect(DETAILS_SAVED).toBe("Document updated");
  });

  it("has one for a built-in document asked to be deleted", () => {
    expect(BUILT_IN_NOT_DELETED).toBe("Cannot delete built-in documents");
  });
});
