/**
 * Loads that fail in the IDE's chrome, each of which used to fail without a
 * word: the list of machines, a machine's example, and the browser's store of
 * ROMs behind the ROM dialog.
 */
import "@/tools/ide/testing/dom-setup";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MachineConfig } from "@/tools/ide/lib/types/machine-config";

type Manifest = typeof import("@/tools/ide/lib/machine-manifest");
const failing: { manifest: Error | null; config: Error | null } = { manifest: null, config: null };

jest.mock("@/tools/ide/lib/machine-manifest", () => {
  const actual = jest.requireActual<Manifest>("@/tools/ide/lib/machine-manifest");
  return {
    ...actual,
    getMachineManifest: () => (failing.manifest ? Promise.reject(failing.manifest) : actual.getMachineManifest()),
    loadMachineConfig: (id: string) => (failing.config ? Promise.reject(failing.config) : actual.loadMachineConfig(id)),
  };
});

import MachineDropdown from "@/tools/ide/components/ui/MachineDropdown";
import RomUploadDialog from "@/tools/ide/components/ui/RomUploadDialog";
import * as persistence from "@/tools/ide/lib/persistence";
import { saveUserRom } from "@/tools/ide/lib/rom-loader";
import { useEditorStore } from "@/tools/ide/store/editor-store";
import { useToastStore } from "@/tools/ide/store/toast-store";

const toasts = () => useToastStore.getState().toasts.map((toast) => `${toast.type}: ${toast.message}`);

afterEach(() => {
  failing.manifest = null;
  failing.config = null;
  jest.restoreAllMocks();
});

describe("the machine dropdown", () => {
  it("says so when the list of machines cannot be loaded", async () => {
    failing.manifest = new Error("Loading chunk 4 failed");

    render(<MachineDropdown value="kim1" onChange={() => undefined} />);

    await waitFor(() => expect(toasts()).toEqual(["error: Could not load the list of machines: Loading chunk 4 failed"]));
  });

  it("says nothing when it loads", async () => {
    render(<MachineDropdown value="kim1" onChange={() => undefined} />);

    await screen.findByText(/KIM-1/);
    expect(toasts()).toEqual([]);
  });
});

describe("a machine's example", () => {
  it("says so when it cannot be loaded, and leaves the editor as it was", async () => {
    act(() => useEditorStore.getState().setSource("; mine\n"));
    failing.config = new Error("Loading chunk 9 failed");

    act(() => useEditorStore.getState().loadExample("kim1"));

    await waitFor(() => expect(toasts()).toEqual(["error: Could not load the example for kim1: Loading chunk 9 failed"]));
    expect(useEditorStore.getState().source).toBe("; mine\n");
  });
});

describe("the ROM dialog, when the browser's ROM storage fails", () => {
  const config = {
    id: "kim1",
    name: "KIM-1",
    roms: [
      { componentId: "monitor", description: "KIM-1 monitor", file: "kim1.rom" },
      { componentId: "chars", description: "Character set", file: "chars.rom" },
    ],
  } as unknown as MachineConfig;
  // One ROM is missing, which is when the dialog is up; the other is the one the cases are about.
  const dialog = () => render(<RomUploadDialog config={config} missingRoms={["chars"]} onRomLoaded={() => undefined} onCancel={() => undefined} />);
  const blocked = () => Promise.reject(new Error("upgrade blocked by another tab"));

  it("says so when it cannot tell whether the user has a ROM of their own", async () => {
    jest.spyOn(persistence, "loadRom").mockImplementation(blocked);

    dialog();

    await waitFor(() => expect(toasts()).toEqual(["error: ROM storage unavailable: upgrade blocked by another tab"]));
  });

  it("keeps a custom ROM marked as one when it could not be removed, and says why", async () => {
    // The slot was redrawn as missing while the user's ROM was still stored and still in use.
    await saveUserRom("kim1", "monitor", new Uint8Array([1, 2, 3]));
    const user = userEvent.setup();
    dialog();
    await user.click(await screen.findByRole("button", { name: "Show all ROM slots" }));
    await screen.findByText("Custom");
    jest.spyOn(persistence, "deleteRom").mockImplementation(blocked);

    await user.click(screen.getByRole("button", { name: "Reset" }));

    await waitFor(() => expect(toasts()).toEqual(["error: monitor: the custom ROM could not be removed: upgrade blocked by another tab"]));
    expect(screen.getByText("Custom")).toBeInTheDocument();
  });
});
