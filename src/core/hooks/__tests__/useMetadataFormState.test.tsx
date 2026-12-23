/**
 * useMetadataFormState: the eight details of a library item, as a form holds them.
 */
import { act, renderHook } from "@testing-library/react";
import { useMetadataFormState } from "../useMetadataFormState";

describe("useMetadataFormState", () => {
  it("opens empty", () => {
    const { result } = renderHook(() => useMetadataFormState());

    expect(result.current.values).toEqual({ name: "", description: "", manufacturer: "", system: "", chip: "", locale: "", source: "", tags: [] });
  });

  it("opens with what it is given, and empty in the rest", () => {
    const { result } = renderHook(() => useMetadataFormState({ name: "Commodore 64", tags: ["petscii"] }));

    expect(result.current.values).toMatchObject({ name: "Commodore 64", tags: ["petscii"], system: "", source: "" });
  });

  it("sets each field by its own setter, and leaves the others", () => {
    const { result } = renderHook(() => useMetadataFormState({ name: "Untitled" }));

    act(() => {
      result.current.setName("C64 Upper");
      result.current.setDescription("Uppercase and graphics");
      result.current.setManufacturer("Commodore");
      result.current.setSystem("C64");
      result.current.setChip("901225-01");
      result.current.setLocale("English");
      result.current.setSource("Dumped from the board");
      result.current.setTags(["petscii", "8x8"]);
    });

    expect(result.current.values).toEqual({
      name: "C64 Upper",
      description: "Uppercase and graphics",
      manufacturer: "Commodore",
      system: "C64",
      chip: "901225-01",
      locale: "English",
      source: "Dumped from the board",
      tags: ["petscii", "8x8"],
    });
  });

  it("keeps each setter the same function, so a field memoised on it is not redrawn", () => {
    const { result } = renderHook(() => useMetadataFormState());
    const before = { ...result.current };

    act(() => result.current.setName("Changed"));

    expect(result.current.setName).toBe(before.setName);
    expect(result.current.setTags).toBe(before.setTags);
  });

  it("does not make a new set of values when a field is set to what it holds", () => {
    const { result } = renderHook(() => useMetadataFormState({ name: "Same" }));
    const before = result.current.values;

    act(() => result.current.setName("Same"));

    expect(result.current.values).toBe(before);
  });

  it("starts over from other values when told to, as a dialog does when opened on another item", () => {
    const { result } = renderHook(() => useMetadataFormState({ name: "First", tags: ["a"], system: "C64" }));
    const reset = result.current.reset;

    act(() => result.current.reset({ name: "Second", chip: "2513" }));

    expect(result.current.values).toEqual({ name: "Second", description: "", manufacturer: "", system: "", chip: "2513", locale: "", source: "", tags: [] });
    expect(result.current.reset).toBe(reset);
  });

  it("does not go back to its opening values when they change later", () => {
    // A form is opened once; an importer that learns a name afterwards sets it.
    const { result, rerender } = renderHook(({ name }) => useMetadataFormState({ name }), { initialProps: { name: "First" } });
    act(() => result.current.setName("Typed"));

    rerender({ name: "Second" });

    expect(result.current.values.name).toBe("Typed");
  });
});
