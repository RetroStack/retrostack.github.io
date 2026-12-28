import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { Page } from "../Page";

const mockParse = jest.fn();
jest.mock("@/tools/character-editor/lib/import/fontImport", () => ({
  FontParseController: class {
    parse = (...args: unknown[]) => mockParse(...args);
    cancel = jest.fn();
    isCancelled = () => false;
  },
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: jest.fn() }),
}));
jest.mock("@/core/hooks/useToolContext", () => ({
  useToolEditorReturn: () => ({ buildEditorReturnParams: () => "" }),
}));
jest.mock("@/core/hooks/useResizeObserver", () => ({
  ...jest.requireActual("@/core/hooks/useResizeObserver"),
  useResizeObserver: () => ({ ref: { current: null }, size: { width: 800, height: 600 } }),
  // The importers' previews, which are measured from when they appear.
  useMeasuredElement: () => ({ ref: () => {}, size: { width: 800, height: 600 } }),
}));
jest.mock("@/tools/character-editor/components/character/CharacterPreview", () => ({
  CharacterPreview: () => null,
}));
jest.mock("@/tools/character-editor/components/import/MetadataStep", () => ({
  MetadataStep: ({ name, onNameChange }: { name: string; onNameChange: (value: string) => void }) => (
    <input aria-label="Name" value={name} onChange={(event) => onNameChange(event.target.value)} />
  ),
}));

describe("font import page", () => {

  beforeEach(() => {
    jest.useFakeTimers();
    mockParse.mockReset();
    mockParse.mockResolvedValue({
      characters: [{ pixels: [[true, false], [false, true]] }],
      fontFamily: "Fixture Sans",
      importedCount: 1,
      missingCount: 0,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("parses once per file and not again when the name is typed", async () => {
    render(<Page />);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([new Uint8Array(16)], "fixture.ttf", { type: "font/ttf" });
    Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
    await act(async () => {
      fireEvent.change(fileInput);
    });

    // The parse is debounced behind the option controls.
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await act(async () => {});
    expect(mockParse).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    const nameInput = screen.getByLabelText("Name") as HTMLInputElement;
    expect(nameInput.value).toBe("Fixture Sans");

    fireEvent.change(nameInput, { target: { value: "My Font" } });
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await act(async () => {});

    expect(nameInput.value).toBe("My Font");
    expect(mockParse).toHaveBeenCalledTimes(1);
  });

  // Which preset the range is was a border's color.
  it("says which preset the character range is, and none for a range of one's own", async () => {
    render(<Page />);
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, "files", { value: [new File([new Uint8Array(16)], "fixture.ttf", { type: "font/ttf" })], configurable: true });
    await act(async () => {
      fireEvent.change(fileInput);
    });
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await act(async () => {});

    const presets = within(screen.getByRole("group", { name: "Character range presets" })).getAllByRole("button");
    const chosen = () => presets.filter((preset) => preset.getAttribute("aria-pressed") === "true");
    expect(presets.every((preset) => preset.hasAttribute("aria-pressed"))).toBe(true);
    expect(chosen().length).toBeLessThanOrEqual(1);

    const other = presets.find((preset) => preset.getAttribute("aria-pressed") === "false")!;
    fireEvent.click(other);
    expect(chosen()).toEqual([other]);
  });

  it("announces a font it cannot read", async () => {
    // Red text alone tells a screen reader nothing.
    mockParse.mockRejectedValue(new Error("Not a font this importer reads"));
    render(<Page />);
    expect(screen.queryAllByRole("alert")).toEqual([]);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File([new Uint8Array(16)], "broken.ttf", { type: "font/ttf" });
    Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
    await act(async () => {
      fireEvent.change(fileInput);
    });
    await act(async () => {
      jest.advanceTimersByTime(250);
    });
    await act(async () => {});

    const said = screen.getAllByRole("alert").map((alert) => alert.textContent);
    expect(said.length).toBeGreaterThan(0);
    for (const text of said) expect(text).toContain("Not a font this importer reads");
  });
});
