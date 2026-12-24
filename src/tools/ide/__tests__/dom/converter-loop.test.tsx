/**
 * The /converter page converted itself in a loop, forever, with nobody touching it.
 *
 * useConverterStore() subscribes to the whole store, so `store` was a new object on every
 * render; that made scheduleConvert a new function on every render, which made the effect
 * depending on it re-run on every render. doConvert() writes its result back to the store,
 * which re-renders the component — so opening the tab pinned a core at a 300ms period.
 */
import "@/tools/ide/testing/dom-setup";
import { render, act } from "@testing-library/react";
import { Page as ConverterUI } from "@/tools/ide/views/assembly-converter/Page";
import { useConverterStore } from "@/tools/ide/store/converter-store";

let converts: number;

beforeEach(() => {
  converts = 0;
  const real = useConverterStore.getState().doConvert;
  useConverterStore.setState({
    doConvert: () => {
      converts++;
      real();
    },
  });
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

/** Let the debounce fire, then let anything it scheduled fire too. */
function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

describe("converter auto-convert", () => {
  it("converts once after the debounce and then stops", () => {
    render(<ConverterUI />);

    advance(300);
    expect(converts).toBe(1);

    // Ten more debounce periods with nobody touching the page. Separate advances so each
    // one flushes effects the way a real browser frame would: before the fix, every one of
    // them produced another conversion, and it never stopped.
    for (let i = 0; i < 10; i++) advance(300);
    expect(converts).toBe(1);
  });

  it("converts again when the input actually changes", () => {
    // The negative test above is only meaningful if the mechanism still works.
    render(<ConverterUI />);
    advance(300);
    expect(converts).toBe(1);

    act(() => {
      useConverterStore.getState().setInputSource("NOP\n");
    });
    advance(300);
    expect(converts).toBe(2);

    advance(3000);
    expect(converts).toBe(2);
  });

  it("debounces a burst of edits into one conversion", () => {
    render(<ConverterUI />);
    advance(300);
    converts = 0;

    for (const src of ["N", "NO", "NOP"]) {
      act(() => {
        useConverterStore.getState().setInputSource(src);
      });
      advance(100); // shorter than the debounce
    }
    expect(converts).toBe(0);

    advance(300);
    expect(converts).toBe(1);
  });
});
