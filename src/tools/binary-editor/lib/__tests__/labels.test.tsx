/**
 * One name for one thing in the Binary ROM Editor.
 *
 * The way back to the library was written out on each page that has one, and
 * read "Go to Binary Editor" on one of them. The compare view called its two
 * files Original and Modified in its columns and Left and Right in its
 * summary. Chiptune Studio's half of this is in its own messages suite.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { BACK_TO_LIBRARY } from "@/tools/binary-editor/lib/messages";
import { compareBinary } from "@/tools/binary-editor/lib/diff/compare";
import { DiffStats } from "@/tools/binary-editor/views/compare/components/DiffNavigator";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("the way back to the library", () => {
  it("is Back to Library", () => {
    expect(BACK_TO_LIBRARY).toBe("Back to Library");
  });

  it("is written only where it is defined", () => {
    const root = join(process.cwd(), "src/tools/binary-editor");
    // A back link's text as a prop or a label. The agent's specs name the control in prose, which is not a link.
    const written = /(backText|backLabel|label)\s*[=:]\s*\{?\s*"Back to\b/;
    const found = sources(root)
      .filter((file) => !file.endsWith("lib/messages.ts"))
      .flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .map((line, index) => ({ line, at: `${file.slice(root.length + 1)}:${index + 1}` }))
          .filter(({ line }) => written.test(line))
          .map(({ at }) => at),
      );

    expect(found).toEqual([]);
  });
});

describe("the compare view's summary", () => {
  it("calls the two files what the columns call them", () => {
    render(<DiffStats diffResult={compareBinary(new Uint8Array([1, 2]), new Uint8Array([1, 3, 4]))} />);

    expect(screen.getByText("Original file:")).toBeInTheDocument();
    expect(screen.getByText("Modified file:")).toBeInTheDocument();
    expect(screen.queryByText(/Left file|Right file/)).toBeNull();
    // The count of changed bytes keeps its own label, beside them.
    expect(screen.getByText("Modified:")).toBeInTheDocument();
  });
});
