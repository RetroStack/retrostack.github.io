/**
 * Whether the source compiled, beside the word Output.
 *
 * It was the last thing in the tab strip, which scrolls: at 1280 it was cut
 * off, and on a phone it was past the edge. Nothing announced it either. The
 * states are the ones the strip had, one at a time.
 */
import { render, screen } from "@testing-library/react";
import { CompileStatus } from "@/tools/gal/components/output/CompileStatus";
import { compile } from "@/tools/gal/lib/compiler/compile";
import type { CompileFailure, CompileResult } from "@/tools/gal/lib/compiler/types";
import { EXAMPLES } from "@/tools/gal/lib/examples";

const RESULT = compile(EXAMPLES[0].code) as CompileResult;
const FAILURE: CompileFailure = {
  success: false,
  errors: [
    { code: 5, message: "Unexpected character", line: 3, column: 7 },
    { code: 16, message: "Output defined twice", line: 9, column: 1 },
  ],
};
/** What is drawn: the words beside the dot. */
const drawn = () => document.querySelector("[data-gal-status] [aria-hidden='true']")!.textContent;
/** What is announced. */
const announced = () => screen.getByRole("status").textContent;

describe("what it draws", () => {
  it("says Compiled for a successful result", () => {
    render(<CompileStatus result={RESULT} isCompiling={false} />);
    expect(drawn()).toBe("Compiled");
  });

  it("counts the errors of a failed result, one in the singular", () => {
    const { rerender } = render(<CompileStatus result={FAILURE} isCompiling={false} />);
    expect(drawn()).toBe("2 errors");

    rerender(<CompileStatus result={{ success: false, errors: [FAILURE.errors[0]!] }} isCompiling={false} />);
    expect(drawn()).toBe("1 error");
  });

  it("shows Compiling alone while a compile is running, over a good design and a failed one", () => {
    // These were three independent conditions, so a recompile rendered
    // "Compiling..." and "Compiled" side by side.
    const { rerender } = render(<CompileStatus result={RESULT} isCompiling />);
    expect(drawn()).toBe("Compiling...");

    rerender(<CompileStatus result={FAILURE} isCompiling />);
    expect(drawn()).toBe("Compiling...");

    rerender(<CompileStatus result={null} isCompiling />);
    expect(drawn()).toBe("Compiling...");
  });

  it("says the output is a file's while one is open, whatever the source is doing", () => {
    render(<CompileStatus result={RESULT} isCompiling fromFile />);
    expect(drawn()).toBe("From a file");
  });

  it("shows no status at all before the first compile", () => {
    render(<CompileStatus result={null} isCompiling={false} />);
    expect(drawn()).toBe("");
  });
});

describe("what it announces", () => {
  it("is a status, in a sentence: the outcome, and how many errors", () => {
    const { rerender } = render(<CompileStatus result={RESULT} isCompiling={false} />);
    expect(announced()).toBe("The source compiled.");

    rerender(<CompileStatus result={FAILURE} isCompiling={false} />);
    expect(announced()).toBe("The source has 2 errors.");

    rerender(<CompileStatus result={RESULT} isCompiling={false} fromFile />);
    expect(announced()).toBe("The output is a file's.");
  });

  it("says nothing new while a compile runs, so a key pressed in a good design is not read out", () => {
    // A status that changes is read out. "Compiling" and then "Compiled", after every pause in typing.
    const { rerender } = render(<CompileStatus result={RESULT} isCompiling={false} />);
    const before = announced();

    rerender(<CompileStatus result={RESULT} isCompiling />);
    expect(announced()).toBe(before);
    rerender(<CompileStatus result={RESULT} isCompiling={false} />);
    expect(announced()).toBe(before);
  });

  it("keeps the words it draws out of what is read, and the words it reads out of sight", () => {
    render(<CompileStatus result={RESULT} isCompiling={false} />);

    // Once each: the two say the same thing.
    expect(screen.getByText("Compiled")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("status").className).toContain("sr-only");
  });
});
