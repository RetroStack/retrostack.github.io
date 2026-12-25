import { deleteQuestion, MAX_NAME_LENGTH, quotedNames, quoteName, plainQuote } from "@/core/agent/lib/confirmText";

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
    expect(deleteQuestion(["A", "B"], "songs", "removed for good.")).toMatchObject({ title: "Delete 2 Songs?", message: '"A" and "B" are removed for good.' });
  });

  // A dialog's title is in Title Case, as its buttons are: the count's noun was left lower case.
  it("puts the counted title in Title Case, whatever case the noun was given in", () => {
    expect(deleteQuestion(["A", "B", "C"], "character sets", "removed.").title).toBe("Delete 3 Character Sets?");
  });

  /*
   * The page's own dialogs ask with the same template. There the user chose
   * the item from a card that shows its name, so the name is shown as it is:
   * escaped, a dash or an emoji in it would read as "\u{2013}".
   */
  it("shows names as they are for the page's own dialog, and escaped for an agent's", () => {
    expect(deleteQuestion(["C64 – PETSCII"], "sets", "removed.", plainQuote)).toMatchObject({
      title: 'Delete "C64 – PETSCII"?',
      message: '"C64 – PETSCII" is removed.',
    });
    expect(deleteQuestion(["C64 – PETSCII"], "sets", "removed.").title).toBe('Delete "C64 \\u{2013} PETSCII"?');
    expect(deleteQuestion(["🎮 A", "B"], "sets", "removed.", plainQuote).message).toBe('"🎮 A" and "B" are removed.');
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

  it("escapes anything that could pass for a quotation mark, which could seem to close the quotation", () => {
    expect(quoteName("A\u201d and B\u201c")).toBe('"A\\u{201D} and B\\u{201C}"');
    expect(quoteName("A\uff02")).toBe('"A\\u{FF02}"');
    // Modifier letters, symbols and punctuation outside ASCII are escaped, whichever list they are missing from.
    for (const lookalike of ["\u02ee", "\u02ba", "\u05f4", "\u3003", "\u2033", "\u301e", "\u275e", "\u{1F676}"]) {
      expect(quoteName(`A${lookalike}`)).toMatch(/^"A\\u\{[0-9A-F]+\}"$/);
    }
  });

  it("escapes letters and marks that draw nothing, such as the Hangul fillers", () => {
    for (const invisible of ["\u3164", "\u115f", "\u1160", "\uffa0", "\u2800", "\u034f", "\u17b4"]) {
      expect(quoteName(`A${invisible}B`)).toMatch(/^"A\\u\{[0-9A-F]+\}B"$/);
    }
  });

  it("shows letters and digits of any script as they are", () => {
    expect(quoteName("Шрифт 8×8")).toBe('"Шрифт 8\\u{D7}8"');
    expect(quoteName("フォント１")).toBe('"フォント１"');
  });

  it("escapes letters that pass for Latin ones in a Latin name", () => {
    expect(quoteName("F\u043ent")).toBe('"F\\u{43E}nt"');
    expect(quoteName("F\u043ent")).not.toBe(quoteName("Font"));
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
