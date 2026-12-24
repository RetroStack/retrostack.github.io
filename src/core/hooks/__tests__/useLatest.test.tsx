/**
 * useLatest: a ref that always holds what the last committed render was given.
 */
import { useLayoutEffect } from "react";
import { act, render, renderHook } from "@testing-library/react";
import { useLatest } from "../useLatest";

describe("useLatest", () => {
  it("holds the value it was first given, and the same ref for the life of the component", () => {
    const { result, rerender } = renderHook(({ value }) => useLatest(value), { initialProps: { value: "first" } });
    const ref = result.current;

    expect(ref.current).toBe("first");
    rerender({ value: "second" });

    expect(result.current).toBe(ref);
    expect(ref.current).toBe("second");
  });

  it("is what a callback made on the first render reads on a later one", () => {
    const seen: string[] = [];
    const { result, rerender } = renderHook(
      ({ name }) => {
        const latest = useLatest({ name });
        // Made once, as a tool binding is: it must not keep the first render's name.
        return useLatest(() => seen.push(latest.current.name)).current;
      },
      { initialProps: { name: "Alpha" } },
    );
    const callback = result.current;

    rerender({ name: "Beta" });
    callback();

    expect(seen).toEqual(["Beta"]);
  });

  it("is already current when the component's own layout effects run, and when its children's do", () => {
    const seen: string[] = [];
    function Child({ read }: { read: () => string }) {
      useLayoutEffect(() => {
        seen.push(`child sees ${read()}`);
      });
      return null;
    }
    function Parent({ value }: { value: string }) {
      const latest = useLatest(value);
      useLayoutEffect(() => {
        seen.push(`parent sees ${latest.current}`);
      });
      // Read through a function: the child runs its effect before the parent has run its own.
      return <Child read={() => latest.current} />;
    }
    const { rerender } = render(<Parent value="one" />);
    seen.length = 0;

    act(() => rerender(<Parent value="two" />));

    // The child's effect runs first and still sees the last commit's value; the parent's own sees the new one.
    expect(seen).toEqual(["child sees one", "parent sees two"]);
  });
});
