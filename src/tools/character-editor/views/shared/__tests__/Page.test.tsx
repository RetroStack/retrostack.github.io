/**
 * The Character ROM Editor's Shared page, where the save can fail.
 *
 * A link's set is decoded, shown, and saved on a click. A save that failed
 * was written into the place where a link that cannot be read is reported:
 * the preview went, "Unable to Load" came, and the only way on was back to
 * the library - with the set, which had loaded perfectly well, gone.
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/character-rom-editor/shared"));

const toasts: { kind: string; message: string }[] = [];
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    success: (message: string) => toasts.push({ kind: "success", message }),
    error: (message: string) => toasts.push({ kind: "error", message }),
  }),
}));

// The library's storage, not the library: the real hook saves what the page hands it.
jest.mock("@/tools/character-editor/lib/storage/characterStorage", () => jest.requireActual("@/tools/character-editor/lib/__tests__/libraryStorage").storageModule());

jest.mock("@/layout/views/Header", () => ({ Header: () => <header data-testid="site-header" /> }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

import { ToolProvider } from "@/core/hooks/useToolContext";
import { installCanvas2D, uninstallCanvas2D } from "@/core/lib/__tests__/canvasFake";
import { createMockCharacter } from "@/tools/character-editor/lib/__tests__/testUtils";
import { encodeCharacterSet } from "@/tools/character-editor/lib/storage/sharing";
import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
import { createDefaultConfig } from "@/tools/character-editor/lib/types";
import { Page } from "../Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";
import { libraryStorage, resetLibraryStorage } from "@/tools/character-editor/lib/__tests__/libraryStorage";
const { push } = navigation;

beforeEach(() => {
  installCanvas2D();
  // The library may store a set under an id of its own; the page must open that one.
  const store = resetLibraryStorage();
  const save = store.save.bind(store);
  jest.spyOn(store, "save").mockImplementation((set) => save({ ...set, metadata: { ...set.metadata, id: "stored-1" } }));
  toasts.length = 0;
  push.mockReset();
  window.location.hash = `#${encodeCharacterSet("Shared font", "From a friend", [createMockCharacter(8, 8, "filled")], createDefaultConfig())}`;
});
afterEach(uninstallCanvas2D);

async function open() {
  render(
    <ToolProvider config={characterEditorConfig}>
      <Page />
    </ToolProvider>,
  );
  await screen.findByDisplayValue("Shared font");
  return userEvent.setup();
}

describe("saving a shared character set", () => {
  it("keeps the preview when the save fails, says why, and can be tried again", async () => {
    jest.mocked(libraryStorage.current.save).mockRejectedValueOnce(new Error("The storage is full."));
    const user = await open();

    await user.click(screen.getByRole("button", { name: "Save to Library" }));

    await waitFor(() => expect(toasts).toContainEqual({ kind: "error", message: "The storage is full." }));
    expect(screen.getByRole("alert")).toHaveTextContent("The storage is full.");
    expect(screen.queryByText("Unable to Load")).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Shared font")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();

    // Nothing was stored. The same click works once the storage does.
    expect(libraryStorage.current.sets).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Save to Library" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/edit?id=stored-1"));
    expect(libraryStorage.current.sets).toHaveLength(1);
  });

  it("says that it saved, and opens the set", async () => {
    const user = await open();

    await user.click(screen.getByRole("button", { name: "Save to Library" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/tools/character-rom-editor/edit?id=stored-1"));
    expect(toasts).toEqual([{ kind: "success", message: "Saved to library" }]);
    expect(libraryStorage.current.sets[0]!.metadata.name).toBe("Shared font");
  });
});

describe("the shared page", () => {
  it("is a page of the site: its header, its title, and the way back to the library", async () => {
    await open();

    expect(screen.getByTestId("site-header")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Shared Character Set" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Library/ })).toHaveAttribute("href", "/tools/character-rom-editor");
  });

  it("says that a link holds no set, on the site's page as well", async () => {
    window.location.hash = "";
    render(
      <ToolProvider config={characterEditorConfig}>
        <Page />
      </ToolProvider>,
    );

    expect(await screen.findByText("No shared character set found in the URL")).toBeInTheDocument();
    expect(screen.getByTestId("site-header")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save to Library" })).not.toBeInTheDocument();
  });
});

/*
 * The set is in the link's fragment, and a second link pasted over the first
 * changes only that: the page is left standing. It read the fragment once,
 * when it mounted, and went on showing the first set.
 */
describe("another link pasted over the first", () => {
  const paste = (name: string) =>
    act(() => {
      window.location.hash = `#${encodeCharacterSet(name, "", [createMockCharacter(8, 8, "empty")], createDefaultConfig())}`;
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

  it("shows the second set, under its own name", async () => {
    await open();

    paste("Another font");

    expect(await screen.findByDisplayValue("Another font")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Shared font")).toBeNull();
  });

  it("drops a name typed for the first set, and saves the second under its own", async () => {
    const user = await open();
    await user.clear(screen.getByDisplayValue("Shared font"));
    await user.type(screen.getByPlaceholderText("Character set name"), "My copy");
    expect(screen.getByDisplayValue("My copy")).toBeInTheDocument();

    paste("Another font");
    await screen.findByDisplayValue("Another font");
    await user.click(screen.getByRole("button", { name: "Save to Library" }));

    await waitFor(() => expect(libraryStorage.current.sets).toHaveLength(1));
    expect(libraryStorage.current.sets[0]!.metadata.name).toBe("Another font");
  });

  it("says a second link is broken, where the first set was", async () => {
    await open();

    act(() => {
      window.location.hash = "#2:not-a-set";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    expect(await screen.findByText("This link is damaged or incomplete. Ask the sender for a new link.")).toBeInTheDocument();
    // Not the decoder's own words, nor the class of what it caught.
    expect(screen.queryByText(/Failed to decode|Error:|Invalid share format/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save to Library" })).not.toBeInTheDocument();
  });
});
