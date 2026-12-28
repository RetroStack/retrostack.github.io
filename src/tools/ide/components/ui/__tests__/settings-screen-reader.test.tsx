/**
 * The setting that has an emulated screen read to a screen reader.
 */
import "@/tools/ide/testing/dom-setup";
import { fireEvent, render, screen } from "@testing-library/react";
import SettingsModal from "@/tools/ide/components/ui/SettingsModal";
import { useDisplayStore } from "@/tools/ide/store/display-store";

beforeEach(() => useDisplayStore.setState({ screenReaderText: false }));

it("is off until it is switched on, and says so", () => {
  render(<SettingsModal onClose={jest.fn()} />);
  const toggle = screen.getByRole("switch", { name: "Screen Reader Text" });
  expect(toggle).toHaveAttribute("aria-checked", "false");

  fireEvent.click(toggle);

  expect(useDisplayStore.getState().screenReaderText).toBe(true);
  expect(screen.getByRole("switch", { name: "Screen Reader Text" })).toHaveAttribute("aria-checked", "true");
});

it("is kept with the other display settings", () => {
  useDisplayStore.getState().setScreenReaderText(true);

  const kept = JSON.parse(window.localStorage.getItem(useDisplayStore.persist.getOptions().name!)!) as { state: Record<string, unknown> };
  expect(kept.state.screenReaderText).toBe(true);
});
