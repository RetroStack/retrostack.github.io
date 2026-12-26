/*
 * The JSON importer's page: a backup made with Export All, or the export
 * wizard's JSON, restored as new sets. Neither file had a way back in.
 */
jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor/import/json"));
jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());
const mockSave = jest.fn<Promise<string>, [CharacterSet]>();
const mockNameExists = jest.fn<Promise<boolean>, [string]>();
jest.mock("@/tools/character-editor/hooks/useCharacterLibrary", () => ({
  useCharacterLibrary: () => ({ save: mockSave, nameExists: mockNameExists, characterSets: [], loading: false, error: null }),
}));
jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToolProvider } from "@/core/hooks/useToolContext";
import { navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
import { serializeCharacterSet } from "@/core/lib/rom/codec";
import { exportAllFile } from "@/tools/character-editor/lib/export/exportAll";
import { exportMultipleToJson } from "@/tools/character-editor/lib/export/jsonExport";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import type { CharacterSet } from "@/tools/character-editor/lib/types";
import { createMockCharacterSet } from "@/tools/character-editor/lib/__tests__/testUtils";
import { Page } from "../json/Page";

const ALPHA = createMockCharacterSet({ metadata: { id: "alpha-id", name: "Alpha" }, characterCount: 2 });
const BETA = createMockCharacterSet({ metadata: { id: "beta-id", name: "Beta" }, characterCount: 3, config: { width: 5, height: 7 } });
const EXPORT_ALL = exportAllFile([serializeCharacterSet(ALPHA), serializeCharacterSet(BETA)]).json;
/** The wizard's JSON, with Beta's pixels left out: a set the file lists and cannot give. */
const WITHOUT_BETA = (() => {
  const file = JSON.parse(exportMultipleToJson([ALPHA, BETA], { format: "json", prettyPrint: false, includePixelData: true, includeMetadata: true, includeConfig: true })) as { characterSets: { characters?: unknown }[] };
  delete file.characterSets[1]!.characters;
  return JSON.stringify(file);
})();

function open() {
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  return userEvent.setup();
}

/** Hand the page a file, as its drop zone or its file browser would. */
function choose(text: string, name = "backup.json", size?: number) {
  const file = new File([text], name, { type: "application/json" });
  if (size !== undefined) Object.defineProperty(file, "size", { value: size });
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

const rows = () => within(screen.getByRole("list", { name: "Character sets in this file" })).getAllByRole("listitem");
const importButton = () => screen.getByRole("button", { name: /^Import \d+ Sets?$/ });

beforeEach(() => {
  toasts.length = 0;
  navigation.push.mockReset();
  mockNameExists.mockReset().mockResolvedValue(false);
  let stored = 0;
  mockSave.mockReset().mockImplementation(async () => `stored-${++stored}`);
});

describe("the JSON importer", () => {
  it("lists the sets a file holds, all of them chosen", async () => {
    open();
    choose(EXPORT_ALL);

    await screen.findByRole("list", { name: "Character sets in this file" });
    expect(rows().map((row) => row.textContent)).toEqual(["Alpha8x8, 2 characters", "Beta5x7, 3 characters"]);
    expect(screen.getAllByRole("switch").map((toggle) => toggle.getAttribute("aria-checked"))).toEqual(["true", "true"]);
    expect(importButton()).toHaveTextContent("Import 2 Sets");
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves each as a new set, says so, and goes to the library", async () => {
    const user = open();
    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });

    await user.click(importButton());

    await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/tools/character-rom-editor"));
    const saved = mockSave.mock.calls.map(([set]) => set);
    expect(saved.map((set) => set.metadata.name)).toEqual(["Alpha", "Beta"]);
    expect(saved.map((set) => set.metadata.id)).not.toContain("alpha-id");
    expect(saved[1]!.characters.map((character) => character.pixels)).toEqual(BETA.characters.map((character) => character.pixels));
    expect(toasts).toEqual([{ kind: "success", message: "Imported 2 character sets" }]);
  });

  it("imports only the sets left chosen", async () => {
    const user = open();
    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });

    await user.click(screen.getByRole("switch", { name: "Import Alpha" }));
    expect(importButton()).toHaveTextContent("Import 1 Set");
    await user.click(importButton());

    await waitFor(() => expect(navigation.push).toHaveBeenCalled());
    expect(mockSave.mock.calls.map(([set]) => set.metadata.name)).toEqual(["Beta"]);
    expect(toasts).toEqual([{ kind: "success", message: "Imported 1 character set" }]);
  });

  it("has nothing to import with none chosen, and chooses all again", async () => {
    const user = open();
    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });

    await user.click(screen.getByRole("button", { name: "Clear Selection" }));
    expect(screen.getByRole("button", { name: "Import 0 Sets" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Select All" }));
    expect(importButton()).toHaveTextContent("Import 2 Sets");
  });

  it("gives a set whose name is taken a free one", async () => {
    mockNameExists.mockImplementation(async (name) => name === "Alpha");
    const user = open();
    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });

    await user.click(importButton());

    await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(2));
    expect(mockSave.mock.calls.map(([set]) => set.metadata.name)).toEqual(["Alpha (2)", "Beta"]);
  });

  it("says which of a file's sets cannot be imported, and why, and offers the rest", async () => {
    open();
    choose(WITHOUT_BETA);

    await screen.findByRole("list", { name: "Character sets in this file" });
    expect(rows().map((row) => row.textContent)).toEqual(["Alpha8x8, 2 characters"]);
    expect(within(screen.getByRole("list", { name: "Not imported" })).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Beta: It has no character data."]);
    expect(importButton()).toHaveTextContent("Import 1 Set");
  });

  it("refuses a file that is not an export, and one too large to be one, and takes another", async () => {
    open();
    choose('{"hello": "world"}', "notes.json");
    expect(await screen.findByRole("alert")).toHaveTextContent("This JSON is not a character set export: it has no list of character sets.");
    expect(screen.queryByRole("list", { name: "Character sets in this file" })).toBeNull();

    choose("{}", "huge.json", 16 * 1024 * 1024 + 1);
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("File too large. Maximum size is 16 MB."));

    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("stays when a set could not be saved, and says which", async () => {
    mockSave.mockReset().mockImplementationOnce(async () => "stored-1").mockRejectedValueOnce(new Error("The storage is full"));
    const user = open();
    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });

    await user.click(importButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Beta could not be saved: The storage is full");
    expect(navigation.push).not.toHaveBeenCalled();
    // What was saved is said, and is not offered again.
    expect(toasts).toEqual([{ kind: "success", message: "Imported 1 character set" }]);
    expect(rows().map((row) => row.textContent)).toEqual(["Beta5x7, 3 characters"]);
  });

  it("goes back to the drop zone for another file", async () => {
    const user = open();
    choose(EXPORT_ALL);
    await screen.findByRole("list", { name: "Character sets in this file" });

    await user.click(screen.getByRole("button", { name: "Choose Another File" }));

    expect(screen.queryByRole("list", { name: "Character sets in this file" })).toBeNull();
    expect(document.querySelector('input[type="file"]')).not.toBeNull();
  });
});
