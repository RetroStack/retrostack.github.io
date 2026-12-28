/**
 * The machine picker, from the keyboard.
 *
 * Its rows were divs that answered a click: nothing said they were options,
 * no arrow moved through them, and Enter in the search box chose a machine
 * only when the search had left exactly one. Choosing took the list away
 * with the focus in it.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import type { MachineManifestEntry } from "@/tools/ide/lib/machine-manifest";

const MACHINES = [
  { id: "trs80-model1", label: "TRS-80 Model 1", cpu: "z80", cpuLabel: "Z80", defaultSyntax: "zilog" },
  { id: "trs80-model3", label: "TRS-80 Model 3", cpu: "z80", cpuLabel: "Z80", defaultSyntax: "zilog" },
  { id: "apple1", label: "Apple I", cpu: "6502", cpuLabel: "6502", defaultSyntax: "mos" },
  { id: "kim1", label: "KIM-1", cpu: "6502", cpuLabel: "6502", defaultSyntax: "mos" },
] as unknown as MachineManifestEntry[];

jest.mock("@/tools/ide/lib/machine-manifest", () => ({ getMachineManifest: () => Promise.resolve(MACHINES) }));

import MachineDropdown from "@/tools/ide/components/ui/MachineDropdown";

jest.useFakeTimers();

async function open(onChange: (machine: MachineManifestEntry) => void = jest.fn()) {
  render(<MachineDropdown value="trs80-model3" onChange={onChange} />);
  // The manifest arrives, and the picker's button is named by the machine it shows.
  await act(async () => {});
  const trigger = screen.getByRole("button", { name: /TRS-80 Model 3/ });
  trigger.focus();
  fireEvent.click(trigger);
  // The search box takes the focus a moment after the list is drawn.
  act(() => jest.runAllTimers());
  return { trigger, search: screen.getByPlaceholderText("Search machines...") };
}

/** The option the keyboard is on: what the search box points at. */
const active = (search: HTMLElement) => {
  const id = search.getAttribute("aria-activedescendant");
  return id ? document.getElementById(id) : null;
};
const press = (search: HTMLElement, key: string) => fireEvent.keyDown(search, { key });

describe("the machine picker's list", () => {
  it("is a list of options in their families, and says which machine is chosen", async () => {
    const { trigger } = await open();

    expect(trigger).toHaveAttribute("aria-haspopup", "listbox");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const list = screen.getByRole("listbox", { name: "Machines" });
    expect(within(list).getAllByRole("option")).toHaveLength(4);
    expect(within(list).queryByRole("textbox")).toBeNull();
    expect(within(within(list).getByRole("group", { name: "TRS-80" })).getAllByRole("option")).toHaveLength(2);
    expect(within(list).getByRole("option", { name: /TRS-80 Model 3/ })).toHaveAttribute("aria-selected", "true");
    expect(within(list).getByRole("option", { name: /Apple I/ })).toHaveAttribute("aria-selected", "false");
  });

  it("opens with the keyboard on the machine that is chosen", async () => {
    const { search } = await open();

    expect(search).toHaveFocus();
    expect(active(search)).toHaveTextContent("TRS-80 Model 3");
  });
});

describe("the machine picker's keys", () => {
  it("move through the machines with the arrows, across families, and stop at the ends", async () => {
    const { search } = await open();

    press(search, "ArrowDown");
    expect(active(search)).toHaveTextContent("Apple I");
    press(search, "ArrowDown");
    press(search, "ArrowDown");
    expect(active(search)).toHaveTextContent("KIM-1");
    press(search, "ArrowUp");
    press(search, "ArrowUp");
    press(search, "ArrowUp");
    press(search, "ArrowUp");
    expect(active(search)).toHaveTextContent("TRS-80 Model 1");
  });

  it("choose the machine the keyboard is on with Enter, and give the focus back to the picker's button", async () => {
    const onChange = jest.fn();
    const { trigger, search } = await open(onChange);

    press(search, "ArrowDown");
    press(search, "Enter");

    expect(onChange).toHaveBeenCalledWith(MACHINES[2]);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("go to the first machine a search leaves", async () => {
    const onChange = jest.fn();
    const { search } = await open(onChange);

    fireEvent.change(search, { target: { value: "6502" } });
    expect(active(search)).toHaveTextContent("Apple I");
    press(search, "ArrowDown");
    press(search, "Enter");

    expect(onChange).toHaveBeenCalledWith(MACHINES[3]);
  });

  it("close the list on Escape with the focus back, and choose nothing", async () => {
    const onChange = jest.fn();
    const { trigger, search } = await open(onChange);

    press(search, "ArrowDown");
    press(search, "Escape");

    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });
});

describe("the machine picker, with a pointer", () => {
  it("chooses the machine clicked, and gives the focus back", async () => {
    const onChange = jest.fn();
    const { trigger } = await open(onChange);

    fireEvent.click(screen.getByRole("option", { name: /KIM-1/ }));

    expect(onChange).toHaveBeenCalledWith(MACHINES[3]);
    expect(trigger).toHaveFocus();
  });
});
