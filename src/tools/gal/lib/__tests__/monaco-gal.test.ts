import type * as Monaco from "monaco-editor";
import {
  GAL_LANGUAGE_ID,
  errorsToMarkers,
  registerGalCompletionProvider,
  registerGalHoverProvider,
  registerGalLanguage,
} from "@/tools/gal/lib/monaco-gal";
import type { CompilerError } from "@/tools/gal/lib/compiler/types";

/**
 * The editor's language support. None of it needs a running Monaco: every
 * entry point takes the `monaco` namespace as an argument, so a recording fake
 * is enough to capture the providers and then call them directly. That follows
 * the repo's pattern of a narrow structural fake over a polyfill, and keeps
 * this suite out of the several megabytes Monaco would otherwise drag in.
 */

type Registrations = {
  languages: string[];
  tokensProviders: string[];
  configurations: string[];
  completion?: Monaco.languages.CompletionItemProvider;
  hover?: Monaco.languages.HoverProvider;
  disposals: number;
};

/** A `monaco` stand-in that records what was registered against it. */
function fakeMonaco(): { monaco: typeof Monaco; recorded: Registrations } {
  const recorded: Registrations = {
    languages: [],
    tokensProviders: [],
    configurations: [],
    disposals: 0,
  };
  const disposable = {
    dispose: () => {
      recorded.disposals++;
    },
  };
  const monaco = {
    languages: {
      register: (language: { id: string }) => recorded.languages.push(language.id),
      setMonarchTokensProvider: (id: string) => recorded.tokensProviders.push(id),
      setLanguageConfiguration: (id: string) => recorded.configurations.push(id),
      registerCompletionItemProvider: (
        _id: string,
        provider: Monaco.languages.CompletionItemProvider
      ) => {
        recorded.completion = provider;
        return disposable;
      },
      registerHoverProvider: (_id: string, provider: Monaco.languages.HoverProvider) => {
        recorded.hover = provider;
        return disposable;
      },
      CompletionItemKind: { Keyword: 17, Class: 5, Variable: 4, Constant: 14 },
    },
  } as unknown as typeof Monaco;
  return { monaco, recorded };
}

/** A text model over `lines`, exposing only what the providers read. */
function model(lines: string[]): Monaco.editor.ITextModel {
  return {
    getLineContent: (lineNumber: number) => lines[lineNumber - 1] ?? "",
    getWordUntilPosition: (position: Monaco.IPosition) => {
      const line = lines[position.lineNumber - 1] ?? "";
      const before = line.slice(0, position.column - 1);
      const word = /[A-Za-z0-9]*$/.exec(before)?.[0] ?? "";
      return {
        word,
        startColumn: position.column - word.length,
        endColumn: position.column,
      };
    },
    getWordAtPosition: (position: Monaco.IPosition) => {
      const line = lines[position.lineNumber - 1] ?? "";
      let start = position.column - 1;
      let end = position.column - 1;
      while (start > 0 && /[A-Za-z0-9]/.test(line[start - 1])) start--;
      while (end < line.length && /[A-Za-z0-9]/.test(line[end])) end++;
      const word = line.slice(start, end);
      return word ? { word, startColumn: start + 1, endColumn: end + 1 } : null;
    },
  } as unknown as Monaco.editor.ITextModel;
}

function complete(
  lines: string[],
  position: { lineNumber: number; column: number },
  pinNames: string[] = []
): string[] {
  const { monaco, recorded } = fakeMonaco();
  registerGalCompletionProvider(monaco, () => pinNames);
  const result = recorded.completion!.provideCompletionItems(
    model(lines),
    position as Monaco.Position,
    {} as Monaco.languages.CompletionContext,
    {} as Monaco.CancellationToken
  ) as Monaco.languages.CompletionList;
  return result.suggestions.map((suggestion) => String(suggestion.label));
}

function hover(
  lines: string[],
  position: { lineNumber: number; column: number }
): string | null {
  const { monaco, recorded } = fakeMonaco();
  registerGalHoverProvider(monaco);
  const result = recorded.hover!.provideHover(
    model(lines),
    position as Monaco.Position,
    {} as Monaco.CancellationToken,
    {} as Monaco.languages.HoverContext<Monaco.languages.Hover>
  ) as Monaco.languages.Hover | null;
  return result ? String(result.contents[0].value) : null;
}

describe("registerGalLanguage", () => {
  it("registers the language, its tokenizer and its configuration under one id", () => {
    const { monaco, recorded } = fakeMonaco();
    registerGalLanguage(monaco);
    expect(recorded.languages).toEqual([GAL_LANGUAGE_ID]);
    expect(recorded.tokensProviders).toEqual([GAL_LANGUAGE_ID]);
    expect(recorded.configurations).toEqual([GAL_LANGUAGE_ID]);
  });
});

/**
 * The colouring, run as Monaco runs it: at each place in a line the first
 * rule of the current state that matches there wins, and a rule may move to
 * another state. Enough of Monarch for a definition as plain as this one.
 */
function colour(lines: string[]): Array<Array<[string, string]>> {
  let definition: { ignoreCase?: boolean; tokenizer: Record<string, Array<[RegExp, string | { token: string; next?: string }]>> } | undefined;
  const { monaco } = fakeMonaco();
  (monaco.languages as unknown as { setMonarchTokensProvider: (id: string, language: typeof definition) => void }).setMonarchTokensProvider = (_id, language) => {
    definition = language;
  };
  registerGalLanguage(monaco);
  const { ignoreCase, tokenizer } = definition!;

  let state = "root";
  return lines.map((line) => {
    const tokens: Array<[string, string]> = [];
    let at = 0;
    while (at < line.length) {
      const hit = tokenizer[state]
        .map(([pattern, action]) => {
          const sticky = new RegExp(pattern.source, `y${ignoreCase ? "i" : ""}`);
          sticky.lastIndex = at;
          const match = sticky.exec(line);
          return match && match[0].length > 0 ? { text: match[0], action } : null;
        })
        .find((candidate) => candidate !== null);
      if (!hit) throw new Error(`No rule of state "${state}" matches ${JSON.stringify(line.slice(at))}`);
      const action = typeof hit.action === "string" ? { token: hit.action } : hit.action;
      if (action.token !== "white") tokens.push([hit.text, action.token]);
      if (action.next) state = action.next.replace(/^@/, "");
      at += hit.text.length;
    }
    return tokens;
  });
}

describe("the colouring", () => {
  it("colours keywords and suffixes however they are cased, as the compiler reads them", () => {
    // The compiler takes gal16v8, gnd and .r; the editor left them plain.
    const [type, pins, equation] = colour(["gal16v8", "a nc gnd Vcc", "q0.r = /a * Ar"]);

    expect(type).toEqual([["gal16v8", "keyword.galtype"]]);
    expect(pins).toEqual([
      ["a", "identifier"],
      ["nc", "keyword.nc"],
      ["gnd", "keyword.power"],
      ["Vcc", "keyword.power"],
    ]);
    expect(equation).toContainEqual([".r", "keyword.suffix"]);
    expect(equation).toContainEqual(["Ar", "keyword.control"]);
  });

  it("colours everything after DESCRIPTION as the comment it is", () => {
    // The compiler reads nothing after the word. Its prose was coloured as code: "AR and SP" as keywords.
    const [equation, heading, prose, more] = colour(["Y = A * B", "DESCRIPTION: what this does", "AR and SP are keywords; GAL22V10 = 1 * 2", "  /OE .T"]);

    expect(equation.map(([, token]) => token)).toEqual(["identifier", "operator", "identifier", "operator", "identifier"]);
    expect(heading[0]).toEqual(["DESCRIPTION", "keyword.description"]);
    expect(heading.slice(1).every(([, token]) => token === "comment")).toBe(true);
    expect(new Set([...prose, ...more].map(([, token]) => token))).toEqual(new Set(["comment"]));
  });

  it("does not take a longer word that begins with DESCRIPTION for it", () => {
    expect(colour(["DESCRIPTIONS", "Y = A"])[1].map(([, token]) => token)).toEqual(["identifier", "operator", "identifier"]);
  });
});

describe("the completion provider - suffixes", () => {
  it("offers the suffixes for a suffix half typed, where it offered pin names", () => {
    // Asked for after "Y.CL", the character before the cursor is L, not the dot.
    expect(complete(["Y.CL"], { lineNumber: 1, column: 5 }, ["Clock", "Data"])).toEqual(["T", "R", "E", "CLK", "ARST", "APRST"]);
  });

  it("offers every suffix after a dot", () => {
    expect(complete(["Q0."], { lineNumber: 1, column: 4 })).toEqual([
      "T",
      "R",
      "E",
      "CLK",
      "ARST",
      "APRST",
    ]);
  });

  it("offers only suffixes after a dot, not pin names", () => {
    expect(complete(["Q0."], { lineNumber: 1, column: 4 }, ["Clock", "Data"])).not.toContain(
      "Clock"
    );
  });

  it("describes what each suffix does", () => {
    const { monaco, recorded } = fakeMonaco();
    registerGalCompletionProvider(monaco, () => []);
    const list = recorded.completion!.provideCompletionItems(
      model(["Q0."]),
      { lineNumber: 1, column: 4 } as Monaco.Position,
      {} as Monaco.languages.CompletionContext,
      {} as Monaco.CancellationToken
    ) as Monaco.languages.CompletionList;
    expect(list.suggestions[0].detail).toContain("Tristate");
  });
});

describe("the completion provider - GAL types", () => {
  it("offers the four device types at the very start of the file", () => {
    expect(complete([""], { lineNumber: 1, column: 1 })).toEqual([
      "GAL16V8",
      "GAL20V8",
      "GAL22V10",
      "GAL20RA10",
    ]);
  });

  it("does not offer device types partway into the first line", () => {
    expect(complete(["GAL16V8 "], { lineNumber: 1, column: 9 })).not.toContain("GAL20V8");
  });

  it("does not offer device types on a later line", () => {
    expect(complete(["GAL16V8", ""], { lineNumber: 2, column: 1 })).not.toContain("GAL16V8");
  });

  it("describes each device", () => {
    const { monaco, recorded } = fakeMonaco();
    registerGalCompletionProvider(monaco, () => []);
    const list = recorded.completion!.provideCompletionItems(
      model([""]),
      { lineNumber: 1, column: 1 } as Monaco.Position,
      {} as Monaco.languages.CompletionContext,
      {} as Monaco.CancellationToken
    ) as Monaco.languages.CompletionList;
    expect(list.suggestions[0].detail).toContain("20-pin GAL");
  });
});

describe("the completion provider - pins and keywords", () => {
  it("offers the pin names the last compile produced", () => {
    // The names come from a callback rather than a snapshot, so an edit that
    // renames a pin is reflected as soon as it compiles.
    const suggestions = complete(["GAL16V8", "", "", "", "W = "], { lineNumber: 5, column: 5 }, [
      "Clock",
      "Data",
    ]);
    expect(suggestions).toContain("Clock");
    expect(suggestions).toContain("Data");
  });

  it("always offers the supply and not-connected keywords", () => {
    const suggestions = complete(["GAL16V8", ""], { lineNumber: 2, column: 1 });
    expect(suggestions).toEqual(expect.arrayContaining(["GND", "VCC", "NC"]));
  });

  it("withholds AR, SP and DESCRIPTION inside the pin declarations", () => {
    // They are only legal below the header, and offering them there would
    // suggest source that cannot compile.
    const suggestions = complete(["GAL16V8", "", "", ""], { lineNumber: 4, column: 1 });
    expect(suggestions).not.toContain("AR");
    expect(suggestions).not.toContain("SP");
    expect(suggestions).not.toContain("DESCRIPTION");
  });

  it("offers AR, SP and DESCRIPTION once past the declarations", () => {
    const suggestions = complete(["GAL16V8", "", "", "", ""], { lineNumber: 5, column: 1 });
    expect(suggestions).toEqual(expect.arrayContaining(["AR", "SP", "DESCRIPTION"]));
  });

  it("offers nothing but keywords when no design has compiled yet", () => {
    expect(complete(["GAL16V8", ""], { lineNumber: 2, column: 1 }, [])).toEqual([
      "GND",
      "VCC",
      "NC",
    ]);
  });
});

describe("the hover provider", () => {
  it("describes a device type", () => {
    expect(hover(["GAL22V10"], { lineNumber: 1, column: 3 })).toContain("10 Output Logic Macro");
  });

  it("describes a suffix only when a dot precedes it", () => {
    expect(hover(["Q0.CLK = A"], { lineNumber: 1, column: 5 })).toContain("Clock input");
  });

  // Any word after a dot was described: as "Unknown suffix", which is what a sentence's next word got.
  it("says nothing of a word after a dot that is no suffix", () => {
    expect(hover(["Y.FOO = A"], { lineNumber: 1, column: 4 })).toBeNull();
    expect(hover(["DESCRIPTION", "see fig.one for the timing"], { lineNumber: 2, column: 10 })).toBeNull();
  });

  it("does not describe a bare word that merely spells a suffix", () => {
    // `R` as a pin name is not the registered-output suffix.
    expect(hover(["R = A"], { lineNumber: 1, column: 1 })).toBeNull();
  });

  it.each(["GND", "VCC", "NC", "AR", "SP", "DESCRIPTION"])("describes %s", (keyword) => {
    expect(hover([`${keyword} = A`], { lineNumber: 1, column: 1 })).toContain(keyword);
  });

  it("returns nothing for an ordinary pin name", () => {
    expect(hover(["Clock = A"], { lineNumber: 1, column: 2 })).toBeNull();
  });

  it("returns nothing when the cursor is not on a word", () => {
    expect(hover(["   "], { lineNumber: 1, column: 2 })).toBeNull();
  });

  it("matches keywords case-insensitively, as the compiler does", () => {
    expect(hover(["gnd = A"], { lineNumber: 1, column: 1 })).toContain("Ground");
  });
});

describe("errorsToMarkers", () => {
  const error = (overrides: Partial<CompilerError> = {}): CompilerError => ({
    code: 5,
    message: "Unexpected character",
    line: 3,
    column: 7,
    ...overrides,
  });

  it("places the marker at the error's own line and column", () => {
    const [marker] = errorsToMarkers([error()]);
    expect(marker).toMatchObject({ startLineNumber: 3, startColumn: 7, endLineNumber: 3 });
  });

  it("spans the error's reported length", () => {
    const [marker] = errorsToMarkers([error({ length: 8 })]);
    expect(marker.endColumn).toBe(15);
  });

  it("spans a single character when the error reports no length", () => {
    // A zero-width range collapses in Monaco and shows no squiggle at all.
    const [marker] = errorsToMarkers([error()]);
    expect(marker.endColumn).toBe(marker.startColumn + 1);
  });

  it("marks every error as an error, not a warning", () => {
    expect(errorsToMarkers([error()])[0].severity).toBe(8);
  });

  it("attributes the marker to the GAL compiler", () => {
    expect(errorsToMarkers([error()])[0].source).toBe("GAL Compiler");
  });

  it("carries the message through unchanged", () => {
    const [marker] = errorsToMarkers([error({ message: "Only one product term allowed" })]);
    expect(marker.message).toBe("Only one product term allowed");
  });

  it("converts every error, keeping their order", () => {
    const markers = errorsToMarkers([error({ line: 1 }), error({ line: 9 })]);
    expect(markers.map((marker) => marker.startLineNumber)).toEqual([1, 9]);
  });

  it("returns nothing for a clean compile", () => {
    expect(errorsToMarkers([])).toEqual([]);
  });
});
