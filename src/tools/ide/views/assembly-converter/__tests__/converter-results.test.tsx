/**
 * What the Assembly Converter says of a conversion that failed, or that left
 * something unconverted.
 *
 * A pair of CPUs that cannot be converted at all was "1 warning" in the
 * warning colour, with the reason in a tooltip and the CPUs by their ids. And
 * of several warnings only the first could be read without hovering.
 */
import "@/tools/ide/testing/dom-setup";
import { act, render, screen, within } from "@testing-library/react";
import { Page as ConverterUI } from "@/tools/ide/views/assembly-converter/Page";
import { useConverterStore } from "@/tools/ide/store/converter-store";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

function converting(state: Partial<ReturnType<typeof useConverterStore.getState>>) {
  render(<ConverterUI />);
  act(() => {
    useConverterStore.setState(state);
    useConverterStore.getState().doConvert();
  });
}

describe("a pair of CPUs that cannot be converted", () => {
  beforeEach(() => converting({ inputSource: "  LDA #$01\n", fromCpu: "m6502", fromVariant: "m6502-standard", toCpu: "z80", toVariant: "z80-zilog" }));

  it("is an error, shown where it can be read, with the CPUs by name", () => {
    expect(screen.getByRole("alert")).toHaveTextContent("MOS 6502 code cannot be converted to Zilog Z80: the two have incompatible instruction sets.");
  });

  it("is not counted as a warning, and nothing is said to have been converted", () => {
    expect(screen.queryByText(/warning/)).toBeNull();
    expect(screen.queryByText("Converted successfully")).toBeNull();
    expect(screen.getByText("Not converted")).toBeInTheDocument();
  });
});

describe("instructions the target CPU does not have", () => {
  // DJNZ and LDIR are the Z80's own: each is left as a comment, and said.
  beforeEach(() => converting({ inputSource: "LOOP: DJNZ LOOP\n  LDIR\n  NOP\n", fromCpu: "z80", fromVariant: "z80-zilog", toCpu: "i8080", toVariant: "i8080-intel" }));

  it("are counted as warnings", () => {
    expect(screen.getByText("2 warnings")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("are each listed, not only the first", () => {
    const list = screen.getByRole("list", { name: "Conversion warnings" });

    expect(within(list).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Line 1: No 8080 equivalent for DJNZ",
      "Line 2: No 8080 equivalent for LDIR",
    ]);
  });
});

describe("a conversion with nothing to say", () => {
  it("shows neither an error nor a list", () => {
    converting({ inputSource: "  NOP\n", fromCpu: "z80", fromVariant: "z80-zilog", toCpu: "z80", toVariant: "z80-modern" });

    expect(screen.getByText("Converted successfully")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("list", { name: "Conversion warnings" })).toBeNull();
  });
});
