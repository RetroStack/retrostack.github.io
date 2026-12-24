/**
 * The cassette deck and the floppy drives, by their buttons and by a file
 * dropped on them: what the machine is told, and what the panel then shows.
 */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import CassetteDeckPanel from "@/tools/ide/components/emulator/CassetteDeckPanel";
import FloppyDrivePanel from "@/tools/ide/components/emulator/FloppyDrivePanel";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";

const fileOf = (name: string, bytes: number[]) => new File([new Uint8Array(bytes)], name);

/** What the machine was told, in order. */
let told: string[];

beforeEach(() => {
  told = [];
  useCassetteStore.getState().setFileName(null);
  useDiskStore.getState().reset();
  useActionsStore.setState({
    onCassetteLoad: (data, name) => told.push(`tape ${name} [${[...data]}]`),
    onCassetteEject: () => told.push("tape out"),
    onDiskLoad: (drive, data, format) => told.push(`disk ${drive} ${data.length} bytes as "${format}"`),
    onDiskEject: (drive) => told.push(`disk out of ${drive}`),
  });
});

afterEach(() => {
  useActionsStore.setState({ onCassetteLoad: null, onCassetteEject: null, onDiskLoad: null, onDiskEject: null });
});

describe("the cassette deck", () => {
  it("loads the file chosen: the machine gets its bytes, and the deck shows its name", async () => {
    const { container } = render(<CassetteDeckPanel />);
    expect(screen.getByText("No Tape")).toBeInTheDocument();

    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileOf("game.cas", [1, 2, 3])] } });

    await waitFor(() => expect(told).toEqual(["tape game.cas [1,2,3]"]));
    expect(screen.getByText("Loaded: game.cas")).toBeInTheDocument();
  });

  it("loads a file dropped on it the same way", async () => {
    const { container } = render(<CassetteDeckPanel />);

    fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: [fileOf("demo.cas", [9])] } });

    await waitFor(() => expect(told).toEqual(["tape demo.cas [9]"]));
    expect(screen.getByText("Loaded: demo.cas")).toBeInTheDocument();
  });

  it("ejects the tape: the machine is told, and the deck is empty again", async () => {
    const { container } = render(<CassetteDeckPanel />);
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileOf("game.cas", [1])] } });
    await screen.findByText("Loaded: game.cas");

    fireEvent.click(screen.getByRole("button", { name: "Eject" }));

    expect(told).toEqual(["tape game.cas [1]", "tape out"]);
    expect(screen.getByText("No Tape")).toBeInTheDocument();
  });
});

describe("the floppy drives", () => {
  /** A drive's row, by its number. */
  const slot = (drive: number) => screen.getByText(`Drive ${drive}:`).closest("div.flex.items-center")! as HTMLElement;

  it("loads the file chosen into that drive, in the format its name says", async () => {
    render(<FloppyDrivePanel />);

    fireEvent.change(slot(2).querySelector('input[type="file"]')!, { target: { files: [fileOf("dos.jv3", [1, 2])] } });

    await waitFor(() => expect(told).toEqual(['disk 2 2 bytes as "jv3"']));
    expect(within(slot(2)).getByText("dos.jv3")).toBeInTheDocument();
    expect(within(slot(0)).getByText("Empty")).toBeInTheDocument();
  });

  it("loads a file dropped on a drive into that drive", async () => {
    render(<FloppyDrivePanel />);

    fireEvent.drop(slot(1), { dataTransfer: { files: [fileOf("games.dsk", [7, 7, 7])] } });

    // A .dsk is read by its content: no format is named.
    await waitFor(() => expect(told).toEqual(['disk 1 3 bytes as ""']));
    expect(within(slot(1)).getByText("games.dsk")).toBeInTheDocument();
  });

  it("ejects a drive's disk: the machine is told, and the drive forgets its name", async () => {
    render(<FloppyDrivePanel />);
    fireEvent.change(slot(0).querySelector('input[type="file"]')!, { target: { files: [fileOf("dos.jv1", [1])] } });
    await within(slot(0)).findByText("dos.jv1");
    // The machine reports the drive as loaded; Eject is offered only then.
    useDiskStore.getState().setDrives([{ drive: 0, track: 0, loaded: true }]);

    fireEvent.click(await within(slot(0)).findByRole("button", { name: "Eject" }));

    expect(told).toEqual(['disk 0 1 bytes as "jv1"', "disk out of 0"]);
    expect(useDiskStore.getState().drives[0]!.fileName).toBeNull();
  });

  it("puts a new blank disk in the first empty drive", async () => {
    render(<FloppyDrivePanel />);
    useDiskStore.getState().setDrives([{ drive: 0, track: 0, loaded: true }]);

    fireEvent.click(screen.getByRole("button", { name: "New Disk" }));
    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    // The dialog's defaults: JV1, 35 tracks of ten 256-byte sectors.
    expect(told).toEqual([`disk 1 ${35 * 10 * 256} bytes as "jv1"`]);
    expect(within(slot(1)).getByText("blank-35t.jv1")).toBeInTheDocument();
    expect(screen.queryByText("Create Blank Disk")).toBeNull();
  });

  describe("the New Disk dialog", () => {
    // jsdom lays nothing out, and the focus trap passes over what has no layout.
    const offsetParent = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetParent");
    beforeAll(() =>
      Object.defineProperty(HTMLElement.prototype, "offsetParent", {
        configurable: true,
        get(this: HTMLElement) {
          return this.parentNode;
        },
      }),
    );
    afterAll(() => {
      if (offsetParent) Object.defineProperty(HTMLElement.prototype, "offsetParent", offsetParent);
    });

    function openDialog() {
      render(<FloppyDrivePanel />);
      const opener = screen.getByRole("button", { name: "New Disk" });
      opener.focus();
      fireEvent.click(opener);
      return opener;
    }

    it("is a dialog, named by its heading", () => {
      openDialog();

      expect(screen.getByRole("dialog", { name: "Create Blank Disk" })).toHaveAttribute("aria-modal", "true");
    });

    it("closes on Escape without making a disk, and gives the focus back", async () => {
      const opener = openDialog();
      const dialog = screen.getByRole("dialog");
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

      fireEvent.keyDown(dialog, { key: "Escape" });

      expect(screen.queryByRole("dialog")).toBeNull();
      expect(told).toEqual([]);
      await waitFor(() => expect(opener).toHaveFocus());
    });

    it("keeps Tab inside it", () => {
      openDialog();
      const dialog = screen.getByRole("dialog");
      const create = within(dialog).getByRole("button", { name: "Create" });

      create.focus();
      fireEvent.keyDown(dialog, { key: "Tab" });

      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(create).not.toHaveFocus();
    });
  });

  it("puts no new disk anywhere when a drive filled up while the dialog was open", () => {
    render(<FloppyDrivePanel />);
    fireEvent.click(screen.getByRole("button", { name: "New Disk" }));
    useDiskStore.setState({ drives: [0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: true, fileName: `disk${drive}.dsk` })) });

    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(told).toEqual([]);
    expect(useDiskStore.getState().drives.map((d) => d.fileName)).toEqual(["disk0.dsk", "disk1.dsk", "disk2.dsk", "disk3.dsk"]);
  });
});
