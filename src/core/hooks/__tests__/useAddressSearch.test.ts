/**
 * The address's query as state a page keeps a view in.
 */
import { act, renderHook } from "@testing-library/react";
import { useAddressSearch } from "../useAddressSearch";

beforeEach(() => window.history.replaceState(null, "", "/resources/components"));
afterEach(() => jest.restoreAllMocks());

it("reads the query the page was opened with", () => {
  window.history.replaceState(null, "", "/resources/components?q=6502");

  expect(renderHook(() => useAddressSearch()).result.current[0]).toBe("?q=6502");
});

it("replaces the query, on the page it is, and says so to everything that reads it", () => {
  window.history.replaceState(null, "", "/resources/components?q=6502#pinout");
  const one = renderHook(() => useAddressSearch());
  const other = renderHook(() => useAddressSearch());

  act(() => one.result.current[1]("?kind=family"));

  expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/resources/components?kind=family#pinout");
  expect(one.result.current[0]).toBe("?kind=family");
  expect(other.result.current[0]).toBe("?kind=family");
});

it("adds nothing to the history: Back leaves the page", () => {
  const { result } = renderHook(() => useAddressSearch());
  const entries = window.history.length;

  act(() => result.current[1]("?q=z80"));
  act(() => result.current[1](""));

  expect(window.history.length).toBe(entries);
  expect(window.location.search).toBe("");
});

it("does not write a query that is the one already there", () => {
  window.history.replaceState(null, "", "/resources/components?q=6502");
  const { result } = renderHook(() => useAddressSearch());
  const replaceState = jest.spyOn(window.history, "replaceState");

  act(() => result.current[1]("?q=6502"));

  expect(replaceState).not.toHaveBeenCalled();
});

it("follows the address when the browser changes it", () => {
  const { result } = renderHook(() => useAddressSearch());

  act(() => {
    window.history.pushState(null, "", "/resources/components?tech=CMOS");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  expect(result.current[0]).toBe("?tech=CMOS");
});
