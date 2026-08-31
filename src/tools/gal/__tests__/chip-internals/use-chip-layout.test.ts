import { renderHook } from "@testing-library/react";
import { useChipLayout } from "@/tools/gal/hooks/chip-internals/useChipLayout";
import { createInitialOLMCConfigs, getChipConfig } from "@/tools/gal/lib/compiler/constants";
import type { GalType, PinInfo } from "@/tools/gal/lib/compiler/types";

/**
 * The hook the Internals viewer calls on every render. Its job is entirely
 * memoization: the three layout calculations are heavy enough that recomputing
 * them per frame is what makes panning the diagram stutter, so what these tests
 * assert is when the results are reused and when they are not.
 */

function olmcsFor(galType: GalType) {
  const config = getChipConfig(galType);
  return createInitialOLMCConfigs(config.numOLMCs + (config.pseudoOlmcs !== null ? 2 : 0));
}

/**
 * A stable empty array. The hook memoizes on the identity of `pinInfo`, so a
 * fresh literal per render would defeat every reuse assertion below.
 */
const NO_PINS: PinInfo[] = [];

function renderFor(galType: GalType, pinInfo: PinInfo[] = NO_PINS) {
  return renderHook(
    (props: { galType: GalType; pinInfo: PinInfo[] }) =>
      useChipLayout({ ...props, olmcConfigs: olmcsFor(props.galType) }),
    { initialProps: { galType, pinInfo } }
  );
}

describe("useChipLayout", () => {
  it("returns a layout, its input columns and one display info per macrocell", () => {
    const { result } = renderFor("GAL16V8");
    expect(result.current.layout.numColumns).toBe(getChipConfig("GAL16V8").numColumns);
    expect(result.current.inputColumns.length).toBeGreaterThan(0);
    expect(result.current.olmcDisplayInfos).toHaveLength(8);
  });

  it.each<GalType>(["GAL16V8", "GAL20V8", "GAL22V10", "GAL20RA10"])(
    "lays out the %s from its own configuration",
    (galType) => {
      const { result } = renderFor(galType);
      const config = getChipConfig(galType);
      expect(result.current.layout.numPins).toBe(config.numPins);
      expect(result.current.olmcDisplayInfos).toHaveLength(config.numOLMCs);
    }
  );

  it("keeps the same layout object across a re-render with unchanged inputs", () => {
    const { result, rerender } = renderFor("GAL16V8");
    const first = result.current.layout;
    rerender({ galType: "GAL16V8", pinInfo: NO_PINS });
    expect(result.current.layout).toBe(first);
  });

  it("keeps the same input columns across a re-render with unchanged inputs", () => {
    const { result, rerender } = renderFor("GAL16V8");
    const { inputColumns } = result.current;
    rerender({ galType: "GAL16V8", pinInfo: NO_PINS });
    expect(result.current.inputColumns).toBe(inputColumns);
  });

  it("recomputes the input columns when the caller passes a fresh array", () => {
    // The memo is identity-based, so a caller that rebuilds pinInfo on every
    // render gets no memoization at all. Pinned because it is the failure mode
    // this hook exists to prevent, and it is invisible from the call site.
    const { result, rerender } = renderFor("GAL16V8");
    const { inputColumns } = result.current;
    rerender({ galType: "GAL16V8", pinInfo: [] });
    expect(result.current.inputColumns).not.toBe(inputColumns);
    expect(result.current.inputColumns).toEqual(inputColumns);
  });

  it("recomputes the layout when the device changes", () => {
    const { result, rerender } = renderFor("GAL16V8");
    const first = result.current.layout;
    rerender({ galType: "GAL22V10", pinInfo: NO_PINS });
    expect(result.current.layout).not.toBe(first);
    expect(result.current.layout.numPins).toBe(24);
  });

  it("re-sizes the macrocell list when the device changes", () => {
    const { result, rerender } = renderFor("GAL16V8");
    expect(result.current.olmcDisplayInfos).toHaveLength(8);
    rerender({ galType: "GAL22V10", pinInfo: NO_PINS });
    expect(result.current.olmcDisplayInfos).toHaveLength(10);
  });

  it("recomputes the input columns when the pin names change", () => {
    // A recompile that renames a pin has to relabel the input buffers.
    const { result, rerender } = renderFor("GAL16V8");
    rerender({
      galType: "GAL16V8",
      pinInfo: [{ number: 2, name: "Clock", type: "INPUT", isNegated: false }],
    });
    expect(result.current.inputColumns.find((column) => column.pinNumber === 2)?.pinName).toBe(
      "Clock"
    );
  });

  it("does not recompute the layout when only the pin names change", () => {
    // Geometry depends on the device alone, so renaming a pin must not
    // rebuild the whole diagram.
    const { result, rerender } = renderFor("GAL16V8");
    const first = result.current.layout;
    rerender({
      galType: "GAL16V8",
      pinInfo: [{ number: 2, name: "Clock", type: "INPUT", isNegated: false }],
    });
    expect(result.current.layout).toBe(first);
  });
});
