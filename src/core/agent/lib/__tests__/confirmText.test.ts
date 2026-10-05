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
    expect(quoteName("Font\nSafe\u202e")).toBe('"Font\\u{A}Safe\\u{202E}"');
    expect(quoteName("a\u200bb")).not.toBe(quoteName("ab"));
    expect(quoteName("a\u00a0b")).toBe('"a\\u{A0}b"');
  });

  it("escapes look-alike quotation marks, which could seem to close the quotation", () => {
    expect(quoteName("A\u201d and B\u201c")).toBe('"A\\u{201D} and B\\u{201C}"');
    expect(quoteName("A\uff02")).toBe('"A\\u{FF02}"');
  });

  it("catches invisible characters outside the basic plane, such as tag characters", () => {
    expect(quoteName("Font\u{E0041}\u{E0042}")).toBe('"Font\\u{E0041}\\u{E0042}"');
  });

  it("escapes stacked combining marks but keeps a single accent", () => {
    expect(quoteName("e\u0301")).toBe('"e\u0301"');
    expect(quoteName("e\u0301\u0301\u0301")).toBe('"e\u0301\\u{301}\\u{301}"');
  });

  it("escapes an ellipsis, so a name cannot fake the shortening mark", () => {
    expect(quoteName("A…[3 more characters]…B")).toBe('"A\\u{2026}[3 more characters]\\u{2026}B"');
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
