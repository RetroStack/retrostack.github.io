import { act, renderHook } from "@testing-library/react";
import * as compiler from "@/tools/gal/lib/compiler/compile";
import type { CompilationResult } from "@/tools/gal/lib/compiler/types";
import { useCompiler } from "@/tools/gal/hooks/useCompiler";
import { EXAMPLES } from "@/tools/gal/lib/examples";

const VALID = EXAMPLES[0].code;

/** The first example's pin declarations with an equation for a pin that was never declared. */
const UNDECLARED_OUTPUT = `${VALID.split("\n").slice(0, 5).join("\n")}\n\n QQ = A\n\nDESCRIPTION:\n`;

function errorCodes(result: CompilationResult | null): number[] {
  return result && !result.success ? result.errors.map((e) => e.code) : [];
}

describe("useCompiler", () => {
  let compileSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    compileSpy = jest.spyOn(compiler, "compile");
  });

  afterEach(() => {
    compileSpy.mockRestore();
    jest.useRealTimers();
  });

  it("has no result and reports a pending compile before the debounce elapses", () => {
    const { result } = renderHook(() => useCompiler(VALID));

    act(() => {
      jest.advanceTimersByTime(299);
    });

    expect(result.current.result).toBeNull();
    expect(result.current.isCompiling).toBe(true);
    expect(compileSpy).not.toHaveBeenCalled();
  });

  it("compiles once the debounce elapses and reports the result", () => {
    const { result } = renderHook(() => useCompiler(VALID));

    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(result.current.isCompiling).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.result).toMatchObject({ success: true, galType: "GAL16V8", mode: "MODE1" });
  });

  it("honours a custom debounce", () => {
    const { result } = renderHook(() => useCompiler(VALID, { debounceMs: 50 }));

    act(() => {
      jest.advanceTimersByTime(50);
    });

    expect(result.current.result).toMatchObject({ success: true });
  });

  it("coalesces rapid source changes into one compile of the last source", () => {
    const { result, rerender } = renderHook(({ source }) => useCompiler(source), {
      initialProps: { source: "GAL16V8" },
    });

    act(() => {
      jest.advanceTimersByTime(100);
    });
    rerender({ source: "GAL16V8\nsig" });
    act(() => {
      jest.advanceTimersByTime(100);
    });
    rerender({ source: VALID });
    act(() => {
      jest.advanceTimersByTime(299);
    });

    expect(compileSpy).not.toHaveBeenCalled();
    expect(result.current.isCompiling).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1);
    });

    expect(compileSpy).toHaveBeenCalledTimes(1);
    expect(compileSpy).toHaveBeenCalledWith(VALID);
    expect(result.current.result).toMatchObject({ success: true });
    expect(result.current.isCompiling).toBe(false);
  });

  it("compile() runs immediately and cancels the pending debounced compile", () => {
    const { result } = renderHook(() => useCompiler(VALID));

    act(() => {
      result.current.compile();
    });

    expect(compileSpy).toHaveBeenCalledTimes(1);
    expect(result.current.result).toMatchObject({ success: true });
    expect(result.current.isCompiling).toBe(false);

    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(compileSpy).toHaveBeenCalledTimes(1);
  });

  it("does not compile on its own when autoCompile is off", () => {
    const { result } = renderHook(() => useCompiler(VALID, { autoCompile: false }));

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(compileSpy).not.toHaveBeenCalled();
    expect(result.current.result).toBeNull();
    expect(result.current.isCompiling).toBe(false);
  });

  it("reports an undeclared output pin as a failed result with error 11", () => {
    const { result } = renderHook(() => useCompiler(UNDECLARED_OUTPUT));

    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(result.current.result).toMatchObject({ success: false });
    expect(errorCodes(result.current.result)).toContain(11);
    expect(result.current.error).toBeNull();
  });

  it("turns an exception thrown by the compiler into a code-50 failure and an error", () => {
    compileSpy.mockImplementation(() => {
      throw new Error("boom");
    });
    const { result } = renderHook(() => useCompiler(VALID));

    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(result.current.error).toEqual(new Error("boom"));
    expect(result.current.result).toEqual({
      success: false,
      errors: [{ code: 50, message: "boom", line: 1, column: 1 }],
    });
    expect(result.current.isCompiling).toBe(false);
  });
});

/*
 * A source that stops compiling took the output with it: every tab became the
 * list of errors, on each key pressed. The build before it is kept, to stay
 * on screen under them.
 */
describe("the last build that succeeded", () => {
  const OTHER = EXAMPLES[1].code;
  const settle = () =>
    act(() => {
      jest.advanceTimersByTime(300);
    });
  const mount = (source: string) => renderHook(({ text }) => useCompiler(text), { initialProps: { text: source } });

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("is nothing until a build has succeeded", () => {
    const { result } = mount(UNDECLARED_OUTPUT);
    settle();

    expect(result.current.result).toMatchObject({ success: false });
    expect(result.current.lastGood).toBeNull();
  });

  it("is kept while the source fails, and is the newer one once a build succeeds again", () => {
    const { result, rerender } = mount(VALID);
    settle();
    const first = result.current.result;
    expect(result.current.lastGood).toBe(first);

    rerender({ text: UNDECLARED_OUTPUT });
    settle();
    expect(result.current.result).toMatchObject({ success: false });
    expect(result.current.lastGood).toBe(first);

    rerender({ text: OTHER });
    settle();
    expect(result.current.lastGood).toBe(result.current.result);
    expect(result.current.lastGood).not.toBe(first);
  });

  it("is let go of for another document, whose errors are then not shown over this one's build", () => {
    const { result, rerender } = mount(VALID);
    settle();

    act(() => result.current.forgetLastGood());
    expect(result.current.lastGood).toBeNull();
    // The result itself stays until the next compile, as it does for any change of the source.
    expect(result.current.result).toMatchObject({ success: true });

    rerender({ text: UNDECLARED_OUTPUT });
    settle();
    expect(result.current.lastGood).toBeNull();
  });

  it("is the build a compile on demand made too", () => {
    const { result } = mount(VALID);

    act(() => result.current.compile());

    expect(result.current.lastGood).toBe(result.current.result);
  });
});
