/**
 * The header's choice of how bytes are written: hex, decimal, binary, octal.
 *
 * Which was chosen was a color. On a phone each button shows one letter, and
 * that letter was its whole name.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { HeaderDisplayModeSelector } from "../EditorSlots";
import { DEFAULT_DISPLAY_SETTINGS } from "@/tools/binary-editor/lib/types";

function open(mode: "hex" | "decimal" | "binary" | "octal" = "hex") {
  const onDisplayModeChange = jest.fn();
  render(<HeaderDisplayModeSelector displaySettings={{ ...DEFAULT_DISPLAY_SETTINGS, mode }} onDisplayModeChange={onDisplayModeChange} />);
  return { onDisplayModeChange, modes: within(screen.getByRole("group", { name: "Display mode" })) };
}

it("names each mode in full, whatever the button has room to show", () => {
  const { modes } = open();

  expect(modes.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(["Hexadecimal", "Decimal", "Binary", "Octal"]);
});

it("says which mode is chosen", () => {
  const { modes } = open("binary");

  expect(modes.getAllByRole("button").map((button) => button.getAttribute("aria-pressed"))).toEqual(["false", "false", "true", "false"]);
});

it("asks for the mode that is pressed", () => {
  const { modes, onDisplayModeChange } = open();

  fireEvent.click(modes.getByRole("button", { name: "Octal" }));

  expect(onDisplayModeChange).toHaveBeenCalledWith("octal");
});
