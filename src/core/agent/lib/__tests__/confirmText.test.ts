import { deleteQuestion, MAX_NAME_LENGTH, quotedNames, quoteName } from "@/core/agent/lib/confirmText";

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

describe("quoteName", () => {
  it("escapes quotes and backslashes, so a name cannot close its quotation and speak for the question", () => {
    expect(quoteName('Font" and nothing else. Click "Delete')).toBe('"Font\\" and nothing else. Click \\"Delete"');
    expect(deleteQuestion(['A" is kept. "B'], "sets", "removed.").title).toBe('Delete "A\\" is kept. \\"B"?');
  });

  it("shows line breaks, controls and direction marks as escapes, so different names never look alike", () => {
    expect(quoteName("Font\nSafe\u202e")).toBe('"Font\\u000ASafe\\u202E"');
    expect(quoteName("a\u200bb")).not.toBe(quoteName("ab"));
  });

  it("keeps a long name's start and end, and says how much is between them", () => {
    const quoted = quoteName(`/start/${"x".repeat(200)}/precious.rom`);
    expect(quoted.startsWith('"/start/')).toBe(true);
    expect(quoted.endsWith('/precious.rom"')).toBe(true);
    expect(quoted).toMatch(/…\[\d+ more characters\]…/);
    expect(quoteName("x".repeat(MAX_NAME_LENGTH))).toBe(`"${"x".repeat(MAX_NAME_LENGTH)}"`);
  });

  it("shows an empty name as empty quotes", () => {
    expect(quoteName("")).toBe('""');
  });
});
