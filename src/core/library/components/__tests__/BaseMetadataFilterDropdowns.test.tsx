/**
 * The filters every library has: manufacturer to pinned, in one order, with
 * a library's own rule for which are left out while they are empty.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { BaseMetadataFilterDropdowns, type BaseMetadataFilterDropdownsProps, type TextMetadataFilterKey } from "../BaseMetadataFilterDropdowns";

const KEYS: TextMetadataFilterKey[] = ["manufacturer", "system", "chip", "locale", "tags", "source"];

function mount(overrides: Partial<BaseMetadataFilterDropdownsProps> = {}, available: Partial<Record<TextMetadataFilterKey, string[]>> = {}) {
  const told: string[] = [];
  const filter = (key: TextMetadataFilterKey) => ({
    available: available[key] ?? [`${key} one`, `${key} two`],
    selected: [],
    onChange: (values: string[]) => told.push(`${key}: ${values.join(", ")}`),
  });
  const props = {
    ...(Object.fromEntries(KEYS.map((key) => [key, filter(key)])) as Record<TextMetadataFilterKey, ReturnType<typeof filter>>),
    pinned: { selected: [], onChange: (values: string[]) => told.push(`pinned: ${values.join(", ")}`) },
    hideEmpty: [],
    ...overrides,
  } as BaseMetadataFilterDropdownsProps;
  render(<BaseMetadataFilterDropdowns {...props} />);
  return told;
}

/** The dropdowns offered, by what each is called, in the order they stand. */
const offered = () => [...document.querySelectorAll("button[aria-haspopup]")].map((button) => button.textContent?.trim());

describe("BaseMetadataFilterDropdowns", () => {
  it("offers the seven filters in the one order", () => {
    mount();

    expect(offered()).toEqual(["Manufacturer", "System", "Chip", "Locale", "Tags", "Source", "Pinned"]);
  });

  it("puts a library's own filter between Locale and Tags", () => {
    mount({ betweenLocaleAndTags: <button aria-haspopup="listbox">File Size</button> });

    expect(offered()).toEqual(["Manufacturer", "System", "Chip", "Locale", "File Size", "Tags", "Source", "Pinned"]);
  });

  it("does not offer a filter it has no handler for", () => {
    mount({ chip: { available: ["6510"], selected: [] }, pinned: { selected: [] } });

    expect(offered()).toEqual(["Manufacturer", "System", "Locale", "Tags", "Source"]);
  });

  it("leaves out an empty filter only where the library says to", () => {
    // The character library keeps Manufacturer to Locale when they are empty; the binary library keeps none.
    mount({ hideEmpty: ["tags", "source"] }, { manufacturer: [], tags: [], source: ["dump"] });

    expect(offered()).toEqual(["Manufacturer", "System", "Chip", "Locale", "Source", "Pinned"]);
  });

  it("tells a filter's handler what was chosen", () => {
    const told = mount();

    fireEvent.click(screen.getByRole("button", { name: /Locale/ }));
    fireEvent.click(screen.getByRole("option", { name: /locale two/ }));

    expect(told).toEqual(["locale: locale two"]);
  });

  it("offers pinned and not pinned, and tells its handler", () => {
    const told = mount();

    fireEvent.click(screen.getByRole("button", { name: /Pinned/ }));
    const options = screen.getAllByRole("option").map((option) => option.textContent?.trim());
    fireEvent.click(screen.getAllByRole("option")[1]!);

    expect(options.length).toBeGreaterThanOrEqual(2);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatch(/^pinned: /);
  });
});
