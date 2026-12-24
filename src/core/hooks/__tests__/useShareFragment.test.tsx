/**
 * useShareFragment: a share link's fragment, decoded, for the page it opens.
 */
import { act, render, renderHook, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useShareFragment } from "../useShareFragment";

const WORDS = { missingMessage: "This link has nothing in it.", fallbackError: "This link could not be opened." };

/** A share that is a number, refused when it is not one. */
const decode = jest.fn((fragment: string) => {
  const value = Number(fragment);
  if (Number.isNaN(value)) throw new Error(`"${fragment}" is not a number`);
  return { value };
});

function go(fragment: string) {
  act(() => {
    window.location.hash = fragment;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

beforeEach(() => {
  decode.mockClear();
  window.location.hash = "";
});

describe("useShareFragment", () => {
  it("gives what the fragment decodes to", () => {
    window.location.hash = "#42";

    const { result } = renderHook(() => useShareFragment(decode, WORDS));

    expect(result.current).toEqual({ status: "ready", data: { value: 42 }, error: null });
    expect(decode).toHaveBeenCalledWith("42");
  });

  it("says the link has nothing in it when there is no fragment, without asking the decoder", () => {
    const { result } = renderHook(() => useShareFragment(decode, WORDS));

    expect(result.current).toEqual({ status: "error", data: null, error: "This link has nothing in it." });
    expect(decode).not.toHaveBeenCalled();
  });

  it("says why a fragment could not be decoded, in the decoder's words", () => {
    window.location.hash = "#forty-two";

    const { result } = renderHook(() => useShareFragment(decode, WORDS));

    expect(result.current).toEqual({ status: "error", data: null, error: '"forty-two" is not a number' });
  });

  it("uses its fallback when the decoder throws something that says nothing", () => {
    window.location.hash = "#1";
    const mute = () => {
      throw null;
    };

    const { result } = renderHook(() => useShareFragment(mute, WORDS));

    expect(result.current.error).toBe("This link could not be opened.");
  });

  it("follows the fragment when another link is pasted over the first", () => {
    // The browser changes a fragment in place: the page is left standing.
    window.location.hash = "#1";
    const { result } = renderHook(() => useShareFragment(decode, WORDS));
    expect(result.current.data).toEqual({ value: 1 });

    go("#2");
    expect(result.current).toEqual({ status: "ready", data: { value: 2 }, error: null });

    go("#nope");
    expect(result.current.status).toBe("error");
  });

  it("decodes a fragment once, however often the page renders", () => {
    window.location.hash = "#7";
    const { result, rerender } = renderHook(() => useShareFragment(decode, WORDS));
    const first = result.current;

    rerender();
    rerender();

    expect(decode).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(first);
  });

  it("is loading where there is no address to read, as when the page is prerendered", () => {
    window.location.hash = "#42";
    function Probe() {
      const share = useShareFragment(decode, WORDS);
      return <p>{share.status}</p>;
    }

    expect(renderToString(<Probe />)).toContain("loading");
    expect(decode).not.toHaveBeenCalled();

    // In the browser the same component reads the address.
    render(<Probe />);
    expect(screen.getByText("ready")).toBeInTheDocument();
  });
});
