/**
 * The Stringy Floppy's wafer, from the panel to the machine.
 *
 * The drive could be plugged in and never had a wafer: the component can
 * load one, make a blank one and give one back, and nothing called it.
 */
import "@/tools/ide/testing/dom-setup";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import StringyFloppyPanel from "@/tools/ide/components/emulator/StringyFloppyPanel";
import { downloads } from "@/core/lib/__tests__/moduleMocks";
import { downloadWafer, ejectWafer, forgetPeripheral, loadWafer, newWafer, readWafer } from "@/tools/ide/lib/peripheral-actions";
import type { WorkerCommand, WorkerEvent } from "@/tools/ide/lib/core/emulator/worker/protocol";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { useWaferStore } from "@/tools/ide/store/wafer-store";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

/** A drive that answers as the machine's does, and keeps what it was asked. */
function drive(answers: Partial<Record<WorkerCommand["type"], WorkerEvent>> = {}) {
  const asked: WorkerCommand[] = [];
  let wafer: Uint8Array | null = null;
  useActionsStore.setState({
    request: (command) => {
      asked.push(command);
      const forced = answers[command.type];
      if (forced) return Promise.resolve(forced);
      if (command.type === "waferLoad") wafer = new Uint8Array(command.data);
      if (command.type === "waferBlank") wafer = new Uint8Array(command.size);
      if (command.type === "waferSave") return Promise.resolve({ type: "waferData", data: wafer!.slice().buffer });
      if (command.type === "waferEject") wafer = null;
      return Promise.resolve({ type: "waferState", loaded: wafer !== null, length: wafer?.length ?? 0, writeProtected: command.type === "waferLoad" && command.writeProtect === true });
    },
  });
  return asked;
}
const NOT_PLUGGED_IN: WorkerEvent = { type: "error", message: "The Stringy Floppy is not plugged in." };
const errorToasts = () => useToastStore.getState().toasts.filter((toast) => toast.type === "error").map((toast) => toast.message);

beforeEach(() => downloads.splice(0));

describe("a wafer", () => {
  it("is put in the drive under its file's name, and the panel's store says what the drive holds", async () => {
    const asked = drive();

    await loadWafer("game.bin", new Uint8Array([1, 2, 3]), true);

    expect(asked).toMatchObject([{ type: "waferLoad", writeProtect: true }]);
    expect([...new Uint8Array((asked[0] as Extract<WorkerCommand, { type: "waferLoad" }>).data)]).toEqual([1, 2, 3]);
    expect(useWaferStore.getState()).toMatchObject({ fileName: "game.bin", length: 3, writeProtected: true });
  });

  it("is made blank at a size in kilobytes, and named for it", async () => {
    const asked = drive();

    await expect(newWafer(16)).resolves.toBe("wafer-16k.bin");

    expect(asked).toEqual([{ type: "waferBlank", size: 16 * 1024 }]);
    expect(useWaferStore.getState()).toMatchObject({ fileName: "wafer-16k.bin", length: 16384, writeProtected: false });
  });

  it("is given back as the file it is now, under the name the drive shows", async () => {
    drive();
    await loadWafer("game.bin", new Uint8Array([9, 8]));

    const wafer = await readWafer();

    expect(wafer.name).toBe("game.bin");
    expect([...wafer.bytes]).toEqual([9, 8]);
  });

  it("is downloaded, and a drive with none says why in a toast", async () => {
    drive();
    await newWafer(4);
    await expect(downloadWafer()).resolves.toBe(true);
    expect(downloads.map((download) => download.name)).toEqual(["wafer-4k.bin"]);

    drive({ waferSave: { type: "error", message: "The drive holds no wafer." } });
    await expect(downloadWafer()).resolves.toBe(false);
    expect(errorToasts()).toEqual(["Could not download the wafer: The drive holds no wafer."]);
  });

  it("is taken out, and the store forgets it", async () => {
    drive();
    await newWafer(4);

    await ejectWafer();

    expect(useWaferStore.getState()).toMatchObject({ fileName: null, length: 0 });
  });

  it("is not named in the store when the machine refuses it", async () => {
    drive({ waferLoad: NOT_PLUGGED_IN });

    await expect(loadWafer("game.bin", new Uint8Array([1]))).rejects.toThrow("The Stringy Floppy is not plugged in.");

    expect(useWaferStore.getState().fileName).toBeNull();
  });

  it("is forgotten when the drive is unplugged, as the stick is let go when the joystick is", async () => {
    drive();
    await newWafer(4);

    forgetPeripheral("stringy-floppy");

    expect(useWaferStore.getState().fileName).toBeNull();
  });
});

describe("the Stringy Floppy panel", () => {
  const button = (name: string) => screen.getByRole("button", { name });

  it("says there is no wafer, and offers only to put one in", () => {
    render(<StringyFloppyPanel />);

    expect(screen.getByText("No wafer")).toBeInTheDocument();
    expect(button("Download")).toBeDisabled();
    expect(button("Eject")).toBeDisabled();
    expect(button("Load")).toBeEnabled();
    expect(button("New Wafer")).toBeEnabled();
  });

  it("makes a blank wafer of the size chosen, shows it, and takes it out again", async () => {
    const asked = drive();
    render(<StringyFloppyPanel />);

    fireEvent.click(button("New Wafer"));
    await waitFor(() => expect(screen.getByText("wafer-16k.bin")).toBeInTheDocument());
    // Its size, beside its name: the size chosen for the next one says "16 KB" too.
    expect(within(screen.getByRole("group", { name: "Wafer in the drive" })).getByText("16 KB")).toBeInTheDocument();
    expect(asked).toEqual([{ type: "waferBlank", size: 16384 }]);

    fireEvent.click(button("Eject"));
    await waitFor(() => expect(screen.getByText("No wafer")).toBeInTheDocument());
  });

  it("loads the file that is picked", async () => {
    const asked = drive();
    render(<StringyFloppyPanel />);
    const file = new File([new Uint8Array([7, 7, 7])], "tape.bin");

    await act(async () => {
      fireEvent.change(screen.getByLabelText("Wafer file"), { target: { files: [file] } });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await waitFor(() => expect(screen.getByText("tape.bin")).toBeInTheDocument());
    expect(asked.map((command) => command.type)).toEqual(["waferLoad"]);
  });

  it("says why when the machine has no such drive", async () => {
    drive({ waferBlank: NOT_PLUGGED_IN });
    render(<StringyFloppyPanel />);

    fireEvent.click(button("New Wafer"));

    await waitFor(() => expect(errorToasts()).toEqual(["The wafer was not made: The Stringy Floppy is not plugged in."]));
  });
});
