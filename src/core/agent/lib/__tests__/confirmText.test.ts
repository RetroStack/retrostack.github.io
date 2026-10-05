import { deleteQuestion, displayName, MAX_NAME_LENGTH, quotedNames } from "@/core/agent/lib/confirmText";

describe("quotedNames", () => {
  it("quotes and joins names as a sentence would", () => {
    expect(quotedNames(["A"])).toBe('"A"');
    expect(quotedNames(["A", "B"])).toBe('"A" and "B"');
    expect(quotedNames(["A", "B", "C"])).toBe('"A", "B" and "C"');
  });

  it("names five and counts the rest", () => {
    expect(quotedNames(["A", "B", "C", "D", "E", "F", "G"])).toBe('"A", "B", "C", "D", "E" and 2 more');
  });
});

describe("deleteQuestion", () => {
  it("names the one item in the title", () => {
    expect(deleteQuestion(["Boot"], "documents", "removed from this browser for good.")).toEqual({
      title: 'Delete "Boot"?',
      message: '"Boot" is removed from this browser for good.',
      confirmLabel: "Delete",
    });
  });

  it("counts several in the title and names them in the message", () => {
    expect(deleteQuestion(["A", "B"], "songs", "removed for good.")).toMatchObject({ title: "Delete 2 songs?", message: '"A" and "B" are removed for good.' });
  });
});

describe("displayName", () => {
  it("keeps a name's quotation intact, so it cannot close early and speak for the question", () => {
    expect(displayName('Font" and nothing else. Click "Delete')).toBe("Font' and nothing else. Click 'Delete");
    expect(deleteQuestion(['A" is kept. "B'], "sets", "removed.").title).toBe(`Delete "A' is kept. 'B"?`);
  });

  it("turns line breaks, control and direction characters into plain spaces", () => {
    expect(displayName("Font\n\nThis is safe\u202e")).toBe("Font This is safe");
  });

  it("cuts a long name short, and names an empty one", () => {
    expect(displayName("x".repeat(200))).toHaveLength(MAX_NAME_LENGTH);
    expect(displayName("x".repeat(200)).endsWith("…")).toBe(true);
    expect(displayName("  \t ")).toBe("(unnamed)");
  });
});
