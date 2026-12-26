/*
 * The strip above the canvas while pixels are selected. It offered Dismiss and
 * nothing else: what could be done with a selection was done by key, which a
 * touch screen has none of.
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SelectionStrip } from "../SelectionStrip";

type Tools = Parameters<typeof SelectionStrip>[0]["tools"];

function tools(over: Partial<Tools["state"]> = {}, clipboard = false) {
  const actions = {
    copyToClipboard: jest.fn(),
    cutSelection: jest.fn(),
    pasteFromClipboard: jest.fn(),
    clearSelectionArea: jest.fn(),
    fillSelection: jest.fn(),
    invertSelection: jest.fn(),
    cancelSelection: jest.fn(),
    cancelMove: jest.fn(),
    commitMove: jest.fn(),
  };
  const state = { selection: { startRow: 0, startCol: 0, endRow: 1, endCol: 1 }, pendingMove: null, ...over } as Tools["state"];
  return { actions, tools: { state, ...actions, hasClipboard: () => clipboard } as Tools };
}
const strip = () => screen.getByRole("toolbar", { name: "Selection" });
const names = () => within(strip()).getAllByRole("button").map((button) => button.textContent);

describe("SelectionStrip", () => {
  it("takes no room with no pixels selected", () => {
    const { tools: none } = tools({ selection: null });

    render(<SelectionStrip tools={none} />);

    expect(screen.queryByRole("toolbar")).toBeNull();
  });

  it("offers what can be done with the selection, and does each when asked", async () => {
    const user = userEvent.setup();
    const { tools: selected, actions } = tools({}, true);
    render(<SelectionStrip tools={selected} />);

    expect(names()).toEqual(["Copy", "Cut", "Paste", "Clear", "Fill", "Invert", "Dismiss"]);
    for (const name of names()) await user.click(within(strip()).getByRole("button", { name: name! }));

    expect(Object.entries(actions).filter(([, action]) => action.mock.calls.length === 1).map(([name]) => name)).toEqual([
      "copyToClipboard",
      "cutSelection",
      "pasteFromClipboard",
      "clearSelectionArea",
      "fillSelection",
      "invertSelection",
      "cancelSelection",
    ]);
  });

  it("has nothing to paste until something was copied", async () => {
    const { tools: selected, actions } = tools({}, false);
    render(<SelectionStrip tools={selected} />);

    expect(within(strip()).getByRole("button", { name: "Paste" })).toBeDisabled();
    await userEvent.setup().click(within(strip()).getByRole("button", { name: "Paste" }));
    expect(actions.pasteFromClipboard).not.toHaveBeenCalled();
  });

  it("asks only whether to keep a move while one is under way, and says how far it is", async () => {
    const user = userEvent.setup();
    const { tools: moving, actions } = tools({ pendingMove: { offset: { row: -1, col: 2 } } as Tools["state"]["pendingMove"] });
    render(<SelectionStrip tools={moving} />);

    expect(strip()).toHaveTextContent("Moving selection:(+2,-1)");
    expect(names()).toEqual(["Cancel", "Confirm"]);
    await user.click(within(strip()).getByRole("button", { name: "Confirm" }));
    await user.click(within(strip()).getByRole("button", { name: "Cancel" }));
    expect([actions.commitMove.mock.calls.length, actions.cancelMove.mock.calls.length]).toEqual([1, 1]);
  });

  it("offers the actions again for a move that has gone nowhere", () => {
    const { tools: still } = tools({ pendingMove: { offset: { row: 0, col: 0 } } as Tools["state"]["pendingMove"] });

    render(<SelectionStrip tools={still} />);

    expect(names()).toContain("Invert");
  });
});
