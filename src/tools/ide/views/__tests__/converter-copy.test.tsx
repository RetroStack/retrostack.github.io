/**
 * Copy on the converter pages says what happened.
 *
 * The copy reports through the IDE's toasts, and only the IDE's own page drew
 * them: on the converters a copy that landed and a copy the browser refused
 * looked the same, which is like nothing.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useConverterStore } from "@/tools/ide/store/converter-store";
import { useTapeConverterStore } from "@/tools/ide/store/tape-converter-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { Page as AssemblyConverterPage } from "@/tools/ide/views/assembly-converter/Page";
import { Page as TapeConverterPage } from "@/tools/ide/views/tape-converter/Page";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

let written: string[];
let refuse: Error | null;

beforeEach(() => {
  written = [];
  refuse = null;
  useToastStore.setState({ toasts: [] });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (text: string) => {
        if (refuse) throw refuse;
        written.push(text);
      },
    },
  });
});

// The two boxes had a placeholder for a name, which goes when there is text in them.
describe("the assembly converter's two boxes", () => {
  it("are named for what they hold, with text in them or without", () => {
    render(<AssemblyConverterPage />);
    act(() => useConverterStore.setState({ inputSource: "    LD A,1\n", outputSource: "    MVI A,1\n" }));

    expect(screen.getByRole("textbox", { name: "Assembly source" })).toHaveValue("    LD A,1\n");
    expect(screen.getByRole("textbox", { name: "Converted output" })).toHaveValue("    MVI A,1\n");
  });
});

describe("the assembly converter's Copy", () => {
  const withOutput = () => {
    render(<AssemblyConverterPage />);
    act(() => useConverterStore.setState({ outputSource: "    MVI A,1\n" }));
    return screen.getByTitle("Copy output to clipboard");
  };

  it("says the output was copied", async () => {
    fireEvent.click(withOutput());

    expect(await screen.findByText("Output copied")).toBeTruthy();
    expect(written).toEqual(["    MVI A,1\n"]);
  });

  it("says so when the browser refuses the clipboard, in the site's words", async () => {
    refuse = new Error("Document is not focused.");

    fireEvent.click(withOutput());

    expect(await screen.findByText("The browser refused access to the clipboard.")).toBeTruthy();
    expect(screen.queryByText("Output copied")).toBeNull();
  });
});

describe("the tape converter's Copy of a BASIC listing", () => {
  it("says the listing was copied", async () => {
    render(<TapeConverterPage />);
    act(() =>
      useTapeConverterStore.setState({
        inputFileName: "game.cas",
        inputFileSize: 2,
        formatId: "cas",
        formatName: "CAS",
        transitionCount: 2,
        parseError: null,
        _transitions: new Float64Array([0, 1]) as never,
        activeTab: "basic",
        basicListing: '10 PRINT "HI"',
        basicVariant: "TRS-80 Level II",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    expect(await screen.findByText("Listing copied")).toBeTruthy();
    expect(written).toEqual(['10 PRINT "HI"']);
  });
});
