/**
 * Leaving the Logic Simulator with work that is in no file.
 *
 * The sheet is kept nowhere: a reload, a link or an agent's navigation
 * dropped it without a word. And New and Open asked "All unsaved changes
 * will be lost" every time, over a blank sheet as over an hour's work, in a
 * browser confirm box.
 */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";
import { triggerDownload } from "@/core/lib/download";
import { Page } from "@/tools/logic/views/Page";
import { mountAgentSurface } from "@/core/agent/testing/runAgentContracts";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("@/core/lib/download", () => ({ triggerDownload: jest.fn() }));

beforeAll(() => {
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value: () => ({ x: 0, y: 0, width: 40, height: 12 }),
  });
});

beforeEach(() => {
  jest.mocked(triggerDownload).mockClear();
  // A browser that has not been here: a sheet left unsaved is kept as a recovery copy.
  window.localStorage.clear();
});

const SURFACE = "/tools/logic";

/** What the site's own navigation tool is to the registry: a call that leaves. */
const leave = defineAgentTool({
  name: "test_leave",
  title: "Leave",
  description: "Open another page.",
  inputSchema: s.object({}),
  effect: "navigate",
});

async function openEditor(answer = true) {
  const { ctx, view } = await mountAgentSurface(<Page />, { surface: SURFACE, confirm: answer });
  const { call, asked } = ctx;
  const left: string[] = [];
  ctx.registry.register({ spec: leave, execute: () => left.push("left") });
  const placeLed = async () => expect(await call("logic_place_device", { type: "LED", x: 40, y: 40 })).toMatchObject({ ok: true });
  return { call, placeLed, asked, left, close: view.unmount };
}

const devicesDrawn = () => document.querySelectorAll("g.devices-layer > g").length;

/** What the browser does before a reload or a closed tab; true when the page asked it to warn. */
function unloadWarns(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("an agent call that leaves the Logic Simulator", () => {
  it("leaves a blank sheet without asking", async () => {
    const { call, asked, left } = await openEditor(false);

    expect(await call("test_leave")).toMatchObject({ ok: true });

    expect(asked).toEqual([]);
    expect(left).toEqual(["left"]);
  });

  it("asks first with unsaved work on the sheet, and stays when the user says so", async () => {
    const { call, placeLed, asked, left } = await openEditor(false);
    await placeLed();

    expect(await call("test_leave")).toMatchObject({ ok: false, error: { code: "declined" } });

    expect(asked).toHaveLength(1);
    expect(asked[0]!.confirmation.title).toBe("Leave Without Saving?");
    expect(left).toEqual([]);
    expect(devicesDrawn()).toBe(1);
  });

  it("leaves without asking once the sheet has been downloaded", async () => {
    const { call, placeLed, asked, left } = await openEditor(false);
    await placeLed();
    expect(await call("logic_save_file", { kind: "circuit", download: true })).toMatchObject({ ok: true });

    expect(await call("test_leave")).toMatchObject({ ok: true });

    expect(asked).toEqual([]);
    expect(left).toEqual(["left"]);
  });

  it("still asks after a save that only handed the text to the agent: the user has no file", async () => {
    const { call, placeLed, asked } = await openEditor(false);
    await placeLed();
    expect(await call("logic_save_file", { kind: "circuit" })).toMatchObject({ ok: true });

    expect(await call("test_leave")).toMatchObject({ ok: false, error: { code: "declined" } });

    expect(asked).toHaveLength(1);
  });
});

describe("reloading or closing the tab", () => {
  it("warns only while the sheet has unsaved work", async () => {
    const { placeLed } = await openEditor();
    expect(unloadWarns()).toBe(false);

    await placeLed();
    expect(unloadWarns()).toBe(true);

    // Save, by its shortcut.
    fireEvent.keyDown(document.body, { key: "s", ctrlKey: true });
    await waitFor(() => expect(unloadWarns()).toBe(false));
    expect(triggerDownload).toHaveBeenCalledTimes(1);
  });
});

/*
 * The leave questions can be answered "leave", and a crash asks nothing: the
 * sheet was then gone. A copy of unsaved work is kept in the browser, and the
 * next visit opens on it.
 */
describe("the next visit after a sheet was left unsaved", () => {
  const question = () => screen.queryByRole("alertdialog", { name: "Recover Unsaved Changes?" });

  it("opens on the question, and Recover puts the sheet back as unsaved work", async () => {
    const first = await openEditor();
    await first.placeLed();
    first.close();

    await openEditor();
    expect(devicesDrawn()).toBe(0);
    fireEvent.click(within(question()!).getByRole("button", { name: "Recover" }));

    await waitFor(() => expect(devicesDrawn()).toBe(1));
    expect(question()).toBeNull();
    expect(unloadWarns()).toBe(true);
  });

  it("deletes the copy at Discard, and does not ask again", async () => {
    const first = await openEditor();
    await first.placeLed();
    first.close();

    const second = await openEditor();
    fireEvent.click(within(question()!).getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(question()).toBeNull());
    expect(devicesDrawn()).toBe(0);
    second.close();

    await openEditor();
    expect(question()).toBeNull();
  });

  it("asks nothing after a sheet that was downloaded", async () => {
    const first = await openEditor();
    await first.placeLed();
    expect(await first.call("logic_save_file", { kind: "circuit", download: true })).toMatchObject({ ok: true });
    first.close();

    await openEditor();
    expect(question()).toBeNull();
  });
});

/*
 * Ctrl+S and Ctrl+O are the simulator's on its page. They were only while
 * the sheet was being edited and nothing was being typed: in a property field,
 * or with the simulation running, Ctrl+S fell through to the browser, which
 * offered to save the web page. And Ctrl+O was compared with a small "o", so
 * it did nothing with Caps Lock on.
 */
describe("the Save and Open chords", () => {
  let pickFile: jest.SpyInstance;
  beforeEach(() => {
    pickFile = jest.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => undefined);
  });
  afterEach(() => {
    pickFile.mockRestore();
    document.querySelectorAll("[data-test-field]").forEach((field) => field.remove());
  });

  /** A field with the cursor in it, as a property's is while it is typed in. */
  function typingInAField(): HTMLInputElement {
    const field = document.createElement("input");
    field.setAttribute("data-test-field", "");
    document.body.appendChild(field);
    field.focus();
    return field;
  }

  /** Press a chord there; true when the page kept the browser from acting on it. */
  const taken = (target: Element, key: string, more: KeyboardEventInit = {}) => !fireEvent.keyDown(target, { key, ctrlKey: true, ...more });

  it("saves from inside a field, and keeps the browser's own Save from opening", async () => {
    const { placeLed } = await openEditor();
    await placeLed();

    expect(taken(typingInAField(), "s")).toBe(true);

    await waitFor(() => expect(triggerDownload).toHaveBeenCalledTimes(1));
  });

  it("keeps the browser's Save from opening while the simulation runs, and saves nothing then", async () => {
    const { call, placeLed } = await openEditor();
    await placeLed();
    expect(await call("logic_set_mode", { mode: "run" })).toMatchObject({ ok: true });

    expect(taken(document.body, "s")).toBe(true);

    expect(triggerDownload).not.toHaveBeenCalled();
  });

  it("opens the file prompt with Caps Lock on, and from inside a field", async () => {
    await openEditor();

    expect(taken(document.body, "O")).toBe(true);
    expect(pickFile).toHaveBeenCalledTimes(1);

    expect(taken(typingInAField(), "o")).toBe(true);
    expect(pickFile).toHaveBeenCalledTimes(2);
  });

  it.each(["c", "x", "v", "z", "y", "a"])("leaves Ctrl+%s in a field to the field", async (key) => {
    const { placeLed } = await openEditor();
    await placeLed();
    const before = devicesDrawn();

    expect(taken(typingInAField(), key)).toBe(false);

    // Nothing was cut, pasted or undone on the sheet behind it.
    expect(devicesDrawn()).toBe(before);
  });

  it("leaves Delete and Backspace in a field to the field", async () => {
    const { placeLed } = await openEditor();
    await placeLed();
    const before = devicesDrawn();

    const field = typingInAField();
    fireEvent.keyDown(field, { key: "Backspace" });
    fireEvent.keyDown(field, { key: "Delete" });

    expect(devicesDrawn()).toBe(before);
  });
});

describe("New and Open", () => {
  let browserConfirm: jest.SpyInstance;
  let pickFile: jest.SpyInstance;
  beforeEach(() => {
    browserConfirm = jest.spyOn(window, "confirm").mockReturnValue(true);
    pickFile = jest.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => undefined);
  });
  afterEach(() => {
    browserConfirm.mockRestore();
    pickFile.mockRestore();
  });

  it("do not ask over a sheet with nothing to lose", async () => {
    await openEditor();

    fireEvent.click(screen.getByRole("button", { name: "New Schematic" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open Schematic" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(pickFile).toHaveBeenCalledTimes(1);
    expect(browserConfirm).not.toHaveBeenCalled();
  });

  it("New asks in the page's own dialog, keeps the sheet on Cancel, and clears it once confirmed", async () => {
    const { placeLed } = await openEditor();
    await placeLed();

    fireEvent.click(screen.getByRole("button", { name: "New Schematic" }));
    const question = screen.getByRole("alertdialog");
    expect(question).toHaveTextContent("Start a New Schematic?");
    expect(question).toHaveTextContent("changes that are not saved to a file");
    expect(browserConfirm).not.toHaveBeenCalled();

    fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(devicesDrawn()).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "New Schematic" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Start New" }));

    await waitFor(() => expect(devicesDrawn()).toBe(0));
    expect(await screen.findByText("Started a new schematic.")).toBeInTheDocument();
    // The new sheet has nothing to lose.
    expect(unloadWarns()).toBe(false);
  });

  it("Open asks before the file picker, and does not open it on Cancel", async () => {
    const { placeLed } = await openEditor();
    await placeLed();

    fireEvent.click(screen.getByRole("button", { name: "Open Schematic" }));
    expect(pickFile).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(pickFile).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Open Schematic" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Open Another Schematic?");
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Open" }));

    expect(pickFile).toHaveBeenCalledTimes(1);
    expect(devicesDrawn()).toBe(1);
  });
});
