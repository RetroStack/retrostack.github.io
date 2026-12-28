import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { JedecViewer } from "@/tools/gal/components/output/JedecViewer";
import { PinTable } from "@/tools/gal/components/output/PinTable";
import { FuseMatrixViewer } from "@/tools/gal/components/output/FuseMatrixViewer";
import { Examples } from "@/tools/gal/components/sidebar/Examples";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { EXAMPLES } from "@/tools/gal/lib/examples";
import { getChipConfig } from "@/tools/gal/lib/compiler/constants";
import type { CompileResult, PinInfo } from "@/tools/gal/lib/compiler/types";

/**
 * The three views a compile result is read through, plus the examples menu.
 * Each is driven with a real compile of a bundled example rather than a
 * hand-built result, so the shapes they render are the shapes they get.
 */

const RESULT = compile(EXAMPLES[0].code) as CompileResult;

describe("JedecViewer - the header", () => {
  it("names the device the file targets", () => {
    // Scoped to the header span: the JEDEC text itself also carries a
    // "Device:" line, and RTL collapses its padding to the same string.
    render(<JedecViewer {...jedecProps()} />);
    expect(screen.getByText(/Device: GAL16V8/, { selector: "span" })).toBeInTheDocument();
  });

  it("shows both checksums as four upper-case hex digits", () => {
    render(
      <JedecViewer jedecText="" fuseChecksum={0x1a} fileChecksum={0xbeef} galType="GAL16V8" securityFuse={false} onSecurityFuseChange={() => {}} />
    );
    expect(screen.getByText(/Fuse Checksum: 001A/)).toBeInTheDocument();
    expect(screen.getByText(/File Checksum: BEEF/)).toBeInTheDocument();
  });

  it("renders the JEDEC text itself", () => {
    render(<JedecViewer {...jedecProps()} />);
    expect(screen.getByText(/\*QF2194/)).toBeInTheDocument();
  });
});

/*
 * The JEDEC writer could set the security fuse and no control reached it. A
 * part programmed with the fuse cannot be read back, so the switch is off
 * until it is turned on, and says what it does while it is on.
 */
describe("JedecViewer - the security fuse", () => {
  it("offers a switch that is off, and asks to turn it on when it is used", () => {
    const onSecurityFuseChange = jest.fn();
    render(<JedecViewer {...jedecProps()} onSecurityFuseChange={onSecurityFuseChange} />);
    const fuse = screen.getByRole("switch", { name: "Security fuse" });

    expect(fuse).toHaveAttribute("aria-checked", "false");
    fireEvent.click(fuse);
    expect(onSecurityFuseChange).toHaveBeenCalledWith(true);
  });

  it("warns that the part cannot be read back while it is on, and says nothing of it while it is off", () => {
    const warning = "The security fuse is set: a part programmed from this file cannot be read back.";
    const { rerender } = render(<JedecViewer {...jedecProps()} />);
    expect(screen.queryByText(warning)).toBeNull();

    rerender(<JedecViewer {...jedecProps()} securityFuse />);
    expect(screen.getByRole("switch", { name: "Security fuse" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("status")).toHaveTextContent(warning);
  });
});

describe("JedecViewer - copying", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  function withClipboard(writeText: jest.Mock) {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
  }

  it("puts the JEDEC text on the clipboard", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    withClipboard(writeText);
    render(<JedecViewer {...jedecProps()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(writeText).toHaveBeenCalledWith(RESULT.jedecText);
  });

  it("confirms the copy, because the button looks identical either way", async () => {
    withClipboard(jest.fn().mockResolvedValue(undefined));
    render(<JedecViewer {...jedecProps()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("announces the confirmation to a screen reader", async () => {
    withClipboard(jest.fn().mockResolvedValue(undefined));
    render(<JedecViewer {...jedecProps()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(screen.getByRole("button", { name: "Copied" })).toHaveAttribute(
      "aria-live",
      "polite"
    );
  });

  describe("when the browser refuses the clipboard", () => {
    const refused = () => jest.fn().mockRejectedValue(new DOMException("Not allowed", "NotAllowedError"));
    /** The old way of copying, which jsdom does not have at all. */
    function withExecCommand(result: boolean | Error) {
      const execCommand = jest.fn(() => {
        if (result instanceof Error) throw result;
        return result;
      });
      Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });
    }

    afterEach(() => {
      Reflect.deleteProperty(document, "execCommand");
    });

    it("says the copy failed, where it said Copied whatever had happened", async () => {
      withClipboard(refused());
      withExecCommand(false);
      render(<JedecViewer {...jedecProps()} />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      });

      expect(screen.getByRole("button", { name: "Copy Failed" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Copied" })).toBeNull();
    });

    it("says so as well when the old way of copying throws", async () => {
      withClipboard(refused());
      withExecCommand(new Error("no"));
      render(<JedecViewer {...jedecProps()} />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      });

      expect(screen.getByRole("button", { name: "Copy Failed" })).toBeInTheDocument();
    });

    it("leaves no helper element behind in the page", async () => {
      withClipboard(refused());
      withExecCommand(new Error("no"));
      render(<JedecViewer {...jedecProps()} />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      });

      expect(document.querySelector("textarea")).toBeNull();
    });
  });

  it("returns to Copy after a couple of seconds", async () => {
    jest.useFakeTimers();
    try {
      withClipboard(jest.fn().mockResolvedValue(undefined));
      render(<JedecViewer {...jedecProps()} />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      });
      act(() => {
        jest.advanceTimersByTime(2000);
      });
      expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it("falls back to execCommand when the clipboard API is unavailable", async () => {
    // Older browsers, and any page served without a secure context.
    withClipboard(jest.fn().mockRejectedValue(new Error("denied")));
    const execCommand = jest.fn().mockReturnValue(true);
    Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });
    render(<JedecViewer {...jedecProps()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(execCommand).toHaveBeenCalledWith("copy");
  });

  it("still confirms when it had to fall back", async () => {
    withClipboard(jest.fn().mockRejectedValue(new Error("denied")));
    Object.defineProperty(document, "execCommand", {
      value: jest.fn().mockReturnValue(true),
      configurable: true,
    });
    render(<JedecViewer {...jedecProps()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("leaves no stray textarea behind after the fallback", async () => {
    withClipboard(jest.fn().mockRejectedValue(new Error("denied")));
    Object.defineProperty(document, "execCommand", {
      value: jest.fn().mockReturnValue(true),
      configurable: true,
    });
    render(<JedecViewer {...jedecProps()} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(document.querySelectorAll("textarea")).toHaveLength(0);
  });
});

describe("JedecViewer - downloading", () => {
  it("names the file after the device", () => {
    // Every download used to be output.jed, so a second one landed as
    // "output (1).jed" and a folder of them said nothing about which was which.
    const anchors: HTMLAnchorElement[] = [];
    const create = document.createElement.bind(document);
    jest.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const element = create(tag);
      if (tag === "a") {
        (element as HTMLAnchorElement).click = jest.fn();
        anchors.push(element as HTMLAnchorElement);
      }
      return element;
    });
    Object.defineProperty(URL, "createObjectURL", { value: () => "blob:x", configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: () => {}, configurable: true });

    render(<JedecViewer {...jedecProps()} />);
    fireEvent.click(screen.getByRole("button", { name: "Download .jed" }));

    expect(anchors.at(-1)?.download).toBe("gal16v8.jed");
    jest.restoreAllMocks();
  });
});

describe("PinTable", () => {
  it("lists every pin of the device", () => {
    render(<PinTable pinInfo={RESULT.pinInfo} galType="GAL16V8" mode={RESULT.mode} />);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    // One header row plus one per pin.
    expect(rows).toHaveLength(RESULT.pinInfo.length + 1);
  });

  it("gives each pin its number, name and type", () => {
    render(<PinTable pinInfo={RESULT.pinInfo} galType="GAL16V8" />);
    const headers = within(screen.getByRole("table")).getAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual(["Pin #", "Name", "Type"]);
  });

  it("names the device", () => {
    render(<PinTable pinInfo={[]} galType="GAL22V10" />);
    expect(screen.getByText("GAL22V10")).toBeInTheDocument();
  });

  it("shows the operating mode when the device has one", () => {
    render(<PinTable pinInfo={[]} galType="GAL16V8" mode="MODE3" />);
    // By its number and what it is for: it read "Mode: MODE3", the compiler's own name for it.
    expect(screen.getByText("Mode 3 (Registered)")).toBeInTheDocument();
    expect(screen.queryByText(/MODE3/)).toBeNull();
  });

  it("shows no mode for a device that has none", () => {
    render(<PinTable pinInfo={[]} galType="GAL22V10" />);
    expect(screen.queryByText(/Mode:/)).not.toBeInTheDocument();
  });

  it.each<[PinInfo["type"], string]>([
    ["INPUT", "Input"],
    ["OUTPUT", "Output"],
    ["CLOCK", "Clock"],
    ["OE", "/OE"],
    ["GND", "GND"],
    ["VCC", "VCC"],
    ["NC", "NC"],
  ])("labels a %s pin as %s", (type, label) => {
    render(
      <PinTable
        pinInfo={[{ number: 1, name: "P1", type, isNegated: false }]}
        galType="GAL16V8"
      />
    );
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("marks a pin declared with a leading slash as negated", () => {
    render(
      <PinTable
        pinInfo={[{ number: 12, name: "Out", type: "OUTPUT", isNegated: true }]}
        galType="GAL16V8"
      />
    );
    const row = within(screen.getByRole("table")).getAllByRole("row")[1];
    expect(row).toHaveTextContent("/Out");
  });

  it("renders an empty table rather than failing when there are no pins", () => {
    render(<PinTable pinInfo={[]} galType="GAL16V8" />);
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(1);
  });
});

describe("FuseMatrixViewer", () => {
  function renderMatrix(galType: CompileResult["galType"] = "GAL16V8") {
    const result = compile(
      EXAMPLES.find((example) => example.galType === galType)?.code ?? EXAMPLES[0].code
    ) as CompileResult;
    render(
      <FuseMatrixViewer
        galType={result.galType}
        jedec={result.jedec}
        olmcConfigs={result.olmcConfigs}
        pinInfo={result.pinInfo}
      />
    );
    return result;
  }

  it("groups the matrix into one block per macrocell", () => {
    renderMatrix();
    const config = getChipConfig("GAL16V8");
    const headings = screen.getAllByText(/^Pin \d+ = /);
    expect(headings).toHaveLength(config.numOLMCs);
  });

  it("shows the polarity bit of each macrocell", () => {
    renderMatrix();
    expect(screen.getAllByText(/^XOR = [01]$/)).toHaveLength(8);
  });

  it("shows the architecture bit on a device that has one", () => {
    renderMatrix();
    expect(screen.getAllByText(/^AC1 = [01]$/)).toHaveLength(8);
  });

  it("says what each macrocell is configured as, and an output's polarity", () => {
    // Simple Gates: W = A * B * C on pin 18, /X = D * E on pin 17; pin 19 is the input A; pin 12 is not used.
    // The viewer was handed every macrocell's configuration and showed none of it.
    renderMatrix();
    const header = (pin: number) => screen.getByText(new RegExp(`^Pin ${pin} = `)).parentElement as HTMLElement;

    expect(header(18)).toHaveTextContent("Type = COMOUT");
    expect(header(18)).toHaveTextContent("Polarity = HIGH");
    expect(header(17)).toHaveTextContent("Polarity = LOW");
    expect(header(19)).toHaveTextContent("Type = INPUT");
    expect(header(19)).not.toHaveTextContent("Polarity");
    expect(header(12)).toHaveTextContent("Type = NOTUSED");
    expect(header(12)).not.toHaveTextContent("Polarity");
  });

  it.each<CompileResult["galType"]>(["GAL16V8", "GAL22V10", "GAL20RA10"])("has one block for each macrocell the %s has", (galType) => {
    renderMatrix(galType);

    expect(screen.getAllByText(/^Type = /)).toHaveLength(getChipConfig(galType).numOLMCs);
  });

  it("names each block after the pin the design assigned", () => {
    const result = renderMatrix();
    const named = result.pinInfo.find((pin) => pin.number === 19);
    expect(screen.getByText(`Pin 19 = ${named?.name}`)).toBeInTheDocument();
  });

  it("labels every fuse row with its address in the matrix", () => {
    renderMatrix();
    // Row 0 exists on every device; its label is the row number, not an index
    // within the macrocell.
    expect(screen.getByText("0")).toBeInTheDocument();
  });
});

describe("Examples", () => {
  it("stays closed until asked", () => {
    render(<Examples onSelectExample={jest.fn()} />);
    expect(screen.queryByText(EXAMPLES[0].description)).not.toBeInTheDocument();
  });

  it("lists every bundled example when opened", () => {
    render(<Examples onSelectExample={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    for (const example of EXAMPLES) {
      expect(screen.getByText(example.name)).toBeInTheDocument();
    }
  });

  it("describes each example and names its device", () => {
    render(<Examples onSelectExample={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    expect(screen.getByText(EXAMPLES[0].description)).toBeInTheDocument();
    expect(screen.getAllByText(EXAMPLES[0].galType).length).toBeGreaterThan(0);
  });

  it("hands the chosen example's source to the caller", () => {
    const onSelectExample = jest.fn();
    render(<Examples onSelectExample={onSelectExample} />);
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    fireEvent.click(screen.getByText(EXAMPLES[0].name));
    expect(onSelectExample).toHaveBeenCalledWith(EXAMPLES[0].code);
  });

  it("closes after a choice is made", () => {
    render(<Examples onSelectExample={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    fireEvent.click(screen.getByText(EXAMPLES[0].name));
    expect(screen.queryByText(EXAMPLES[0].description)).not.toBeInTheDocument();
  });

  it("closes again when the trigger is clicked a second time", () => {
    render(<Examples onSelectExample={jest.fn()} />);
    const trigger = screen.getByRole("button", { name: /Examples/ });
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    expect(screen.queryByText(EXAMPLES[0].description)).not.toBeInTheDocument();
  });

  // It closed through a sheet laid over the whole page to catch the press; it closes as every other menu does.
  it("closes on a press outside it, without selecting anything", () => {
    const onSelectExample = jest.fn();
    const { container } = render(<Examples onSelectExample={onSelectExample} />);
    fireEvent.click(screen.getByRole("button", { name: /Examples/ }));
    expect(container.querySelector(".fixed.inset-0")).toBeNull();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText(EXAMPLES[0].description)).not.toBeInTheDocument();
    expect(onSelectExample).not.toHaveBeenCalled();
  });
});

function jedecProps() {
  return {
    jedecText: RESULT.jedecText,
    fuseChecksum: RESULT.fuseChecksum,
    fileChecksum: RESULT.fileChecksum,
    galType: RESULT.galType,
    securityFuse: false,
    onSecurityFuseChange: () => {},
  };
}
