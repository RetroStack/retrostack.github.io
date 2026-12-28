/**
 * Return-to-editor navigation.
 *
 * Every sub-page a tool can reach from its editor — import, export, share —
 * takes its back link from this hook, and it had no test. The failure it
 * guards against is not visual: it is a user who opened Export from an open
 * document, finished, and was dropped back on the library with their edit
 * still unsaved somewhere behind them.
 */
import { renderHook } from "@testing-library/react";
import { useEditorReturn } from "../useEditorReturn";

let params = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useSearchParams: () => params,
}));

const OPTIONS = {
  defaultBackUrl: "/tools/character-rom-editor",
  editPagePath: "/tools/character-rom-editor/edit",
};

function withSearch(search: string) {
  params = new URLSearchParams(search);
  return renderHook(() => useEditorReturn(OPTIONS)).result.current;
}

describe("useEditorReturn", () => {
  it("goes back to the library when the page was opened from the library", () => {
    const result = withSearch("");

    expect(result.isFromEditor).toBe(false);
    expect(result.backUrl).toBe("/tools/character-rom-editor");
    expect(result.backLabel).toBe("Back to Library");
    expect(result.editId).toBeNull();
  });

  it("goes back to the open document when the page was opened from the editor", () => {
    const result = withSearch("from=editor&editId=abc123");

    expect(result.isFromEditor).toBe(true);
    expect(result.backUrl).toBe("/tools/character-rom-editor/edit?id=abc123");
    expect(result.backLabel).toBe("Back to Editor");
    expect(result.editId).toBe("abc123");
  });

  it("needs both halves of the context, not just the flag", () => {
    // `from=editor` with no id cannot build a URL that reopens anything, so it
    // has to fall back rather than navigate to a blank editor.
    expect(withSearch("from=editor").backUrl).toBe("/tools/character-rom-editor");
    expect(withSearch("editId=abc123").isFromEditor).toBe(false);
  });

  it("takes a caller's own fallback label", () => {
    params = new URLSearchParams();
    const { result } = renderHook(() =>
      useEditorReturn({ ...OPTIONS, defaultBackLabel: "Back to Systems" }),
    );

    expect(result.current.backLabel).toBe("Back to Systems");
  });

  // The id is read from the address, and went back into one as it stood.
  it("writes the document's id into an address as one value, whatever is in it", () => {
    const result = withSearch("from=editor&editId=x%26id%3Dy%20z");

    expect(result.editId).toBe("x&id=y z");
    expect(result.backUrl).toBe("/tools/character-rom-editor/edit?id=x%26id%3Dy%20z");
    expect(result.buildEditorReturnParams()).toBe("from=editor&editId=x%26id%3Dy%20z");
  });

  it("passes the editor context on to the next page", () => {
    const result = withSearch("from=editor&editId=abc123");

    expect(result.buildEditorReturnParams()).toBe("from=editor&editId=abc123");
    expect(result.buildReturnUrl("/tools/character-rom-editor/export")).toBe(
      "/tools/character-rom-editor/export?from=editor&editId=abc123",
    );
  });

  it("appends to a path that already carries a query", () => {
    const result = withSearch("from=editor&editId=abc123");

    expect(result.buildReturnUrl("/tools/character-rom-editor/import?format=bdf")).toBe(
      "/tools/character-rom-editor/import?format=bdf&from=editor&editId=abc123",
    );
  });

  it("leaves a path alone when there is no context to carry", () => {
    const result = withSearch("");

    expect(result.buildEditorReturnParams()).toBe("");
    expect(result.buildReturnUrl("/tools/character-rom-editor/export")).toBe(
      "/tools/character-rom-editor/export",
    );
  });
});
