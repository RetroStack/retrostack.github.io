/**
 * The edit view's dialogs: which of a set of choices is chosen.
 *
 * It was a color and nothing else. A screen reader heard the choices and not
 * which one held; the nine anchor positions had a tooltip for a name.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { libraryOpened, resetLibraryStorage, storeSet } from "@/tools/character-editor/lib/__tests__/libraryStorage";
import { createMockCharacterSet, createMockCharacters } from "@/tools/character-editor/lib/__tests__/testUtils";
import type { CharacterSetConfig } from "@/tools/character-editor/lib/types";
import { AsciiMapModal } from "../AsciiMapModal";
import { HexPasteModal } from "../HexPasteModal";
import { ImportCharactersModal } from "../ImportCharactersModal";
import { ResizeModal } from "../ResizeModal";
import { ScaleModal } from "../ScaleModal";
import { TextPreviewModal } from "../TextPreviewModal";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

const CONFIG: CharacterSetConfig = { width: 8, height: 8, padding: "right", bitDirection: "msb" };
const ANCHORS = ["Top Left", "Top Center", "Top Right", "Middle Left", "Middle Center", "Middle Right", "Bottom Left", "Bottom Center", "Bottom Right"];

beforeEach(() => {
  installCanvas2D();
  resetLibraryStorage();
});
afterEach(uninstallCanvas2D);

/** The buttons of a named group, and the ones among them that say they are chosen. */
function choices(name: string) {
  const buttons = within(screen.getByRole("group", { name })).getAllByRole("button");
  return {
    buttons,
    chosen: () => buttons.filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.getAttribute("aria-label") ?? button.textContent),
    allSay: () => buttons.every((button) => button.hasAttribute("aria-pressed")),
    press: (label: string) => fireEvent.click(buttons.find((button) => (button.getAttribute("aria-label") ?? button.textContent) === label)!),
  };
}

describe("Paste Hex", () => {
  it("says which bit direction and padding it reads with, and follows a press", () => {
    render(<HexPasteModal isOpen onClose={jest.fn()} currentConfig={CONFIG} onImport={jest.fn()} />);
    const direction = choices("Bit Direction");
    const padding = choices("Padding");

    expect(direction.chosen()).toEqual(["MSB"]);
    expect(padding.chosen()).toEqual(["Right"]);
    expect(direction.allSay() && padding.allSay()).toBe(true);

    direction.press("LSB");
    padding.press("Left");

    expect(direction.chosen()).toEqual(["LSB"]);
    expect(padding.chosen()).toEqual(["Left"]);
  });

  // A set's byte order may be unnamed, which means big-endian. Unnamed, neither button was shown as chosen.
  it("says the byte order of a character wider than a byte, big where the set names none", () => {
    render(<HexPasteModal isOpen onClose={jest.fn()} currentConfig={{ ...CONFIG, width: 16 }} onImport={jest.fn()} />);
    const order = choices("Byte Order");

    expect(order.chosen()).toEqual(["Big"]);

    order.press("Little");
    expect(order.chosen()).toEqual(["Little"]);
  });

  it("opens on the byte order the set has", () => {
    render(<HexPasteModal isOpen onClose={jest.fn()} currentConfig={{ ...CONFIG, width: 16, byteOrder: "little" }} onImport={jest.fn()} />);

    expect(choices("Byte Order").chosen()).toEqual(["Little"]);
  });
});

describe("Scale", () => {
  function open() {
    render(<ScaleModal isOpen onClose={jest.fn()} onScale={jest.fn()} characters={createMockCharacters(4, 8, 8)} selectedIndices={new Set([0])} config={CONFIG} />);
  }

  it("says which preset the factor is, and none for a factor of one's own", () => {
    open();
    const factor = choices("Scale Factor");
    expect(factor.chosen()).toHaveLength(1);

    const other = factor.buttons.find((button) => button.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);
    expect(factor.chosen()).toEqual([other.textContent]);

    const own = screen.getByRole("spinbutton", { name: "Custom scale factor" });
    fireEvent.change(own, { target: { value: "1.37" } });
    fireEvent.blur(own);
    expect(factor.chosen()).toEqual([]);
  });

  it("says which algorithm is chosen", () => {
    open();
    const algorithm = choices("Algorithm");
    expect(algorithm.chosen()).toHaveLength(1);
    expect(algorithm.allSay()).toBe(true);

    const other = algorithm.buttons.find((button) => button.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);

    expect(algorithm.buttons.filter((button) => button.getAttribute("aria-pressed") === "true")).toEqual([other]);
  });

  it("names the nine anchor positions, and says which one holds", () => {
    open();
    const anchor = choices("Anchor Position");

    expect(anchor.buttons.map((button) => button.getAttribute("aria-label"))).toEqual(ANCHORS);
    expect(anchor.chosen()).toHaveLength(1);

    anchor.press("Bottom Right");
    expect(anchor.chosen()).toEqual(["Bottom Right"]);
  });
});

describe("Resize", () => {
  it("resizes from the anchor that says it is chosen", () => {
    const onResize = jest.fn();
    render(<ResizeModal isOpen onClose={jest.fn()} currentWidth={8} currentHeight={8} onResize={onResize} />);
    const anchor = choices("Anchor Position");

    anchor.press("Middle Center");
    expect(anchor.chosen()).toEqual(["Middle Center"]);

    const width = screen.getByLabelText("Width");
    fireEvent.change(width, { target: { value: "10" } });
    fireEvent.blur(width);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onResize).toHaveBeenCalledWith(10, 8, "mc");
  });
});

describe("Text Preview", () => {
  it("says which scale the text is drawn at", () => {
    render(<TextPreviewModal isOpen onClose={jest.fn()} characters={createMockCharacters(40, 8, 8)} config={CONFIG} colors={{ foreground: "#ffffff", background: "#000000", gridColor: "#333333" }} />);
    const scale = choices("Scale");
    expect(scale.chosen()).toHaveLength(1);

    const other = scale.buttons.find((button) => button.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);

    expect(scale.chosen()).toEqual([other.textContent]);
  });
});

describe("ASCII Map", () => {
  it("says which character of the map is the one selected", () => {
    render(<AsciiMapModal isOpen onClose={jest.fn()} characters={createMockCharacters(128, 8, 8)} selectedIndex={65} onSelect={jest.fn()} />);

    const pressed = screen.getAllByRole("button").filter((button) => button.getAttribute("aria-pressed") === "true");
    expect(pressed.map((button) => button.getAttribute("title"))).toEqual([expect.stringContaining("#65")]);
    expect(screen.getByTitle(/^#66 /)).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Import Characters", () => {
  async function toCharacters() {
    // Taller than the set it goes into, so the dialog asks where to anchor.
    storeSet(createMockCharacterSet({ metadata: { id: "tall", name: "Tall Set" }, config: { width: 8, height: 16 }, characters: createMockCharacters(6, 8, 16, ["checkerboard"]) }));
    render(<ImportCharactersModal isOpen onClose={jest.fn()} currentConfig={CONFIG} onImport={jest.fn()} />);
    await libraryOpened();
    fireEvent.click(await screen.findByText("Tall Set"));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
  }
  const cell = (index: number) => screen.getByTitle(`Character ${index}`);

  it("says which characters are selected", async () => {
    await toCharacters();
    expect(cell(0)).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(cell(0));

    expect(cell(0)).toHaveAttribute("aria-pressed", "true");
    expect(cell(1)).toHaveAttribute("aria-pressed", "false");
  });

  it("says whether selection mode is on, under one name", async () => {
    await toCharacters();
    const mode = screen.getByRole("button", { name: "Selection mode" });
    expect(mode).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(mode);

    expect(screen.getByRole("button", { name: "Selection mode" })).toHaveAttribute("aria-pressed", "true");
  });

  it("names the anchor positions of its resize step, and says which one holds", async () => {
    await toCharacters();
    fireEvent.click(cell(0));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    const anchor = choices("Anchor Position");

    expect(anchor.buttons.map((button) => button.getAttribute("aria-label"))).toEqual(ANCHORS);
    expect(anchor.chosen()).toEqual(["Top Left"]);

    anchor.press("Bottom Center");
    expect(anchor.chosen()).toEqual(["Bottom Center"]);
  });
});
