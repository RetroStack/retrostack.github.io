/**
 * The character ROM regions a detection finds, without a mouse.
 *
 * A region was shown in the grid by a click anywhere on its card, which is a
 * div: the keyboard reached only the card's other button, and nothing said
 * which region the grid was showing.
 */
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { CharacterRomPanel } from "../CharacterRomPanel";

/** 2 KB that reads as 256 characters of 8x8, as the detection's own tests build it. */
function characterRom(): Uint8Array {
  const data = new Uint8Array(2048);
  for (let i = 0; i < data.length; i++) data[i] = i % 8 === 0 || i % 8 === 7 ? 0x00 : 0x3c;
  return data;
}

/** The panel with the highlight kept as the edit page keeps it. */
function Host({ onSelect }: { onSelect: (start: number, end: number) => void }) {
  const [highlighted, setHighlighted] = useState<{ start: number; end: number } | null>(null);
  return (
    <CharacterRomPanel
      data={characterRom()}
      fileName="chargen.bin"
      highlightedRegion={highlighted}
      onSelectRegion={(start, end) => {
        setHighlighted({ start, end });
        onSelect(start, end);
      }}
    />
  );
}

async function detected(onSelect = jest.fn()) {
  jest.useFakeTimers();
  render(<Host onSelect={onSelect} />);
  fireEvent.click(screen.getByRole("button", { name: /Detect Character ROM Regions/ }));
  await act(async () => {
    jest.advanceTimersByTime(50);
  });
  jest.useRealTimers();
  return { onSelect, shows: () => screen.getAllByRole("button", { name: "Show in Grid" }) };
}

afterEach(() => jest.useRealTimers());

it("shows a region in the grid from a button, and says which region the grid is showing", async () => {
  const { onSelect, shows } = await detected();
  expect(shows().length).toBeGreaterThan(0);
  expect(shows().every((button) => button.getAttribute("aria-pressed") === "false")).toBe(true);

  fireEvent.click(shows()[0]!);

  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(shows()[0]).toHaveAttribute("aria-pressed", "true");
  expect(shows().slice(1).every((button) => button.getAttribute("aria-pressed") === "false")).toBe(true);
});

it("is reached with Tab and pressed with Enter", async () => {
  const { onSelect, shows } = await detected();
  const user = userEvent.setup();

  for (let presses = 0; presses < 12 && document.activeElement !== shows()[0]; presses++) await user.tab();
  expect(shows()[0]).toHaveFocus();
  await user.keyboard("{Enter}");

  expect(onSelect).toHaveBeenCalledTimes(1);
});

it("opens a region in the Character ROM Editor without also showing it in the grid", async () => {
  const { onSelect } = await detected();

  fireEvent.click(screen.getAllByRole("button", { name: /Open in Character ROM Editor/ })[0]!);

  expect(onSelect).not.toHaveBeenCalled();
});
