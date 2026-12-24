/**
 * What a library card's overflow menu offers, read off the rendered card:
 * each item's label, in order, with whether it is disabled and why. Each
 * tool's card pins its own menu with this.
 */
import { fireEvent, screen, within } from "@testing-library/react";

export interface OfferedItem {
  label: string | null;
  disabled?: true;
  title?: string;
  danger?: true;
}

/** Open the card's menu and read it. A card with nothing to offer has no menu button. */
export function offered(menuLabel: RegExp = /actions|menu|more/i): OfferedItem[] {
  const opener = screen.queryByRole("button", { name: menuLabel });
  if (!opener) return [];
  fireEvent.click(opener);
  const items = within(screen.getByRole("menu")).getAllByRole("menuitem").map((item) => ({
    label: item.textContent,
    ...((item as HTMLButtonElement).disabled && { disabled: true as const }),
    ...(item.getAttribute("title") && { title: item.getAttribute("title")! }),
    ...(/text-red|status-error|danger/.test(item.className) && { danger: true as const }),
  }));
  fireEvent.click(opener);
  return items;
}

/** Every handler a card can be given, as spies. */
export function handlers() {
  return {
    onEdit: jest.fn(),
    onExport: jest.fn(),
    onDelete: jest.fn(),
    onDuplicate: jest.fn(),
    onRename: jest.fn(),
    onEditMetadata: jest.fn(),
    onTogglePinned: jest.fn(),
  };
}

/** Choose the item called `label` from the card's menu. */
export function choose(label: string, menuLabel: RegExp = /actions|menu|more/i): void {
  fireEvent.click(screen.getByRole("button", { name: menuLabel }));
  fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: label }));
}
