/**
 * The cassette deck and the floppy drives, by their buttons and by a file
 * dropped on them: what the machine is told, and what the panel then shows.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import CassetteDeckPanel from "@/tools/ide/components/emulator/CassetteDeckPanel";
import FloppyDrivePanel from "@/tools/ide/components/emulator/FloppyDrivePanel";
import { useActionsStore } from "@/tools/ide/store/actions-store";
import { useCassetteStore } from "@/tools/ide/store/cassette-store";
import { useDiskStore } from "@/tools/ide/store/disk-store";
import { useEmulatorStore } from "@/tools/ide/store/emulator-store";
import { BLANK_DISK_FORMATS, BLANK_DISK_TRACKS, DISK_IMAGE_EXTENSIONS, DRIVE_IMAGE_EXTENSIONS, blankDisk } from "@/tools/ide/lib/blank-disk";
import { useToastStore } from "@/tools/ide/store/toast-store";
import { CASSETTE_DECK_EXTENSIONS } from "@/tools/ide/lib/tape-converter/constants";
import { downloads } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/core/lib/download", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").downloadModule());

const fileOf = (name: string, bytes: number[]) => new File([new Uint8Array(bytes)], name);
/** Disks a drive takes: one track of ten sectors, and a blank JV3. */
const ONE_TRACK = new Uint8Array(10 * 256);
const JV3 = new Uint8Array(blankDisk("jv3", 35).data);

/** What the machine was told, in order. */
let told: string[];
/** What the machine says its reader left out of a tape put in the deck, and why it would not take one. */
let leftOut: string[];
let tapeRefused: string | null;

beforeEach(() => {
  told = [];
  leftOut = [];
  tapeRefused = null;
  useToastStore.setState({ toasts: [] });
  useCassetteStore.getState().reset();
  useDiskStore.getState().reset();
  useActionsStore.setState({
    onCassetteEject: () => told.push("tape out"),
    // The deck answers a tape, Stop and Rewind with what it then holds.
    request: (command) => {
      if (command.type === "cassetteLoad") {
        told.push(`tape ${command.filename} [${[...new Uint8Array(command.data)]}]`);
        return Promise.resolve(tapeRefused ? { type: "error", message: tapeRefused } : { type: "cassetteState", mode: "idle", position: 0, length: 1000, clockHz: 1000, warnings: leftOut });
      }
      told.push(command.type);
      const { length } = useCassetteStore.getState();
      return Promise.resolve({ type: "cassetteState", mode: command.type === "cassetteRewind" ? "playing" : "idle", position: command.type === "cassetteRewind" ? 0 : 400, length, clockHz: 1000 });
    },
    onDiskLoad: (drive, data, format) => told.push(`disk ${drive} ${data.length} bytes as "${format}"`),
    onDiskEject: (drive) => told.push(`disk out of ${drive}`),
  });
});

afterEach(() => {
  useActionsStore.setState({ request: null, onCassetteEject: null, onDiskLoad: null, onDiskEject: null, onDiskSave: null });
  downloads.length = 0;
});

describe("the cassette deck", () => {
  it("loads the file chosen: the machine gets its bytes, and the deck shows its name", async () => {
    const { container } = render(<CassetteDeckPanel />);
    expect(screen.getByText("No tape")).toBeInTheDocument();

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
    expect(screen.getByText("No tape")).toBeInTheDocument();
  });

  /*
   * A tape's reader may leave something out of it: a block it does not know,
   * a choice it cannot offer. The machine says so when the tape goes in, and
   * the deck showed the tape as loaded and nothing else.
   */
  it("says what the tape's reader left out of it, under the tape, until the tape is taken out", async () => {
    leftOut = ["TZX block 4B is not one this reader plays, so the tape is played without it."];
    const { container } = render(<CassetteDeckPanel />);
    expect(screen.queryByRole("list", { name: "What was left out of the tape" })).toBeNull();

    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileOf("game.tzx", [1])] } });

    const said = await screen.findByRole("list", { name: "What was left out of the tape" });
    expect(within(said).getByText("TZX block 4B is not one this reader plays, so the tape is played without it.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Eject" }));
    expect(screen.queryByRole("list", { name: "What was left out of the tape" })).toBeNull();
  });

  it("says why the machine would not take a tape, and goes on showing the tape that is in the deck", async () => {
    const { container } = render(<CassetteDeckPanel />);
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileOf("first.cas", [1])] } });
    await screen.findByText("Loaded: first.cas");

    // The deck named the tape it had been handed, whether or not the machine could read it.
    tapeRefused = 'Could not load "broken.tzx": TZX block 18 (CSW recording) gives a sample rate of 0.';
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [fileOf("broken.tzx", [2])] } });

    await waitFor(() => expect(useToastStore.getState().toasts.map((toast) => [toast.type, toast.message])).toEqual([["error", tapeRefused]]));
    expect(screen.getByText("Loaded: first.cas")).toBeInTheDocument();
  });
});

/*
 * The light on each drive was on for any drive with a disk in it. It is the
 * drive's light: on while the machine has the drive in use.
 */
describe("a drive's light", () => {
  const drives = (...states: { loaded: boolean; active: boolean }[]) =>
    act(() => useDiskStore.getState().setDrives(states.map((state, drive) => ({ drive, track: 0, ...state }))));

  it("is off for a drive that only holds a disk, and on for the one in use", () => {
    render(<FloppyDrivePanel />);

    drives({ loaded: true, active: false }, { loaded: true, active: true }, { loaded: false, active: false });

    expect(screen.getByRole("img", { name: "Drive 0: disk loaded" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Drive 1: in use" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Drive 2: empty" })).toBeInTheDocument();
  });

  it("goes off when the machine lets the drive go", () => {
    render(<FloppyDrivePanel />);
    drives({ loaded: true, active: true });
    expect(screen.getByRole("img", { name: "Drive 0: in use" })).toBeInTheDocument();

    drives({ loaded: true, active: false });

    expect(screen.queryByRole("img", { name: "Drive 0: in use" })).toBeNull();
  });

  it("is on for a drive in use with no disk in it", () => {
    render(<FloppyDrivePanel />);

    drives({ loaded: false, active: true });

    expect(screen.getByRole("img", { name: "Drive 0: in use" })).toBeInTheDocument();
  });
});

/*
 * The deck and the drives opened for every machine. On one with no interface
 * for them a tape or a disk went in, was named, and reached nothing.
 */
describe("a machine with no cassette interface or no floppy drives", () => {
  const machine = (state: { loadedMachineId: string | null; hasCassette: boolean; hasDisk: boolean }) => useEmulatorStore.setState(state);
  afterEach(() => machine({ loadedMachineId: null, hasCassette: false, hasDisk: false }));

  it("is told so by the deck, which offers nothing to load", () => {
    machine({ loadedMachineId: "kim1", hasCassette: false, hasDisk: false });

    const { container } = render(<CassetteDeckPanel />);

    expect(screen.getByText(/This machine has no cassette interface\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load" })).toBeNull();
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it("is told so by the drives, which offer no drive and no new disk", () => {
    machine({ loadedMachineId: "trs80-model1", hasCassette: true, hasDisk: false });

    render(<FloppyDrivePanel />);

    expect(screen.getByText(/This machine has no floppy drives\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New Disk" })).toBeNull();
    expect(screen.queryByText(/Drive 0/)).toBeNull();
  });

  it("has its deck and its drives where the machine has the interfaces", () => {
    machine({ loadedMachineId: "trs80-model1-ei", hasCassette: true, hasDisk: true });

    render(
      <>
        <CassetteDeckPanel />
        <FloppyDrivePanel />
      </>,
    );

    expect(screen.queryByText(/This machine has no/)).toBeNull();
    expect(screen.getByRole("button", { name: "Rewind" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New Disk" })).toBeInTheDocument();
  });

  it("says nothing of the kind before a machine has loaded", () => {
    machine({ loadedMachineId: null, hasCassette: false, hasDisk: false });

    render(
      <>
        <CassetteDeckPanel />
        <FloppyDrivePanel />
      </>,
    );

    expect(screen.queryByText(/This machine has no/)).toBeNull();
  });
});

/*
 * Stop took the tape out of the deck and left its name on show. A tape played
 * to its end could not be played again. And the tape's length, which is time,
 * was shown as kilobytes.
 */
describe("the cassette deck's transport", () => {
  const button = (name: string) => screen.getByRole("button", { name });
  /** A tape in the deck: a thousand ticks of a clock that ticks a thousand times a second. */
  function tapeInTheDeck(mode: "idle" | "playing" | "recording" = "playing", position = 250) {
    act(() => {
      useCassetteStore.getState().setFileName("game.cas");
      useCassetteStore.getState().setTransport(mode, position, 1000, 1000);
    });
  }

  it("holds the tape at Stop: the machine is asked to stop, and the deck still shows the tape", async () => {
    render(<CassetteDeckPanel />);
    tapeInTheDeck();
    expect(screen.getByText("Playing: game.cas")).toBeInTheDocument();

    fireEvent.click(button("Stop"));

    await waitFor(() => expect(screen.getByText("Loaded: game.cas")).toBeInTheDocument());
    expect(told).toEqual(["cassetteStop"]);
    expect(useCassetteStore.getState()).toMatchObject({ mode: "idle", position: 400, length: 1000, fileName: "game.cas" });
    expect(button("Stop")).toBeDisabled();
  });

  it("rewinds the tape, and plays it from its start", async () => {
    render(<CassetteDeckPanel />);
    tapeInTheDeck("idle", 1000);

    fireEvent.click(button("Rewind"));

    await waitFor(() => expect(screen.getByText("Playing: game.cas")).toBeInTheDocument());
    expect(told).toEqual(["cassetteRewind"]);
    expect(useCassetteStore.getState()).toMatchObject({ mode: "playing", position: 0 });
  });

  it("offers Rewind only for a tape, and not while one is being recorded", () => {
    render(<CassetteDeckPanel />);
    expect(button("Rewind")).toBeDisabled();

    tapeInTheDeck("playing");
    expect(button("Rewind")).toBeEnabled();

    tapeInTheDeck("recording");
    expect(button("Rewind")).toBeDisabled();
  });

  it("says where the tape stands and how long it is as time: T-states were shown as kilobytes", () => {
    render(<CassetteDeckPanel />);
    act(() => {
      useCassetteStore.getState().setFileName("game.cas");
      // 65 seconds into a tape of 125, on a machine whose clock runs at 1.78 MHz.
      useCassetteStore.getState().setTransport("playing", 65 * 1_780_000, 125 * 1_780_000, 1_780_000);
    });

    expect(screen.getByText("1m 05s of 2m 05s")).toBeInTheDocument();
    expect(screen.queryByText(/\bKB\b|\bMB\b/)).toBeNull();
    expect(screen.getByText("52%")).toBeInTheDocument();
  });

  it("says how long a recording has run", () => {
    render(<CassetteDeckPanel />);
    act(() => useCassetteStore.getState().setTransport("recording", 12_300, 0, 1000));

    expect(screen.getByText("Recording...")).toBeInTheDocument();
    expect(screen.getByText("12.3s")).toBeInTheDocument();
  });

  it("shows a tape that has played to its end as at its end, however far the clock ran past it", () => {
    render(<CassetteDeckPanel />);
    tapeInTheDeck("idle", 1004);

    expect(screen.getByText("1.0s of 1.0s")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("says why when the machine cannot stop or rewind", async () => {
    useActionsStore.setState({ request: () => Promise.resolve({ type: "error", message: "This machine has no cassette interface." }) });
    render(<CassetteDeckPanel />);
    tapeInTheDeck();

    fireEvent.click(button("Rewind"));

    await waitFor(() => expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual(["The tape was not rewound: This machine has no cassette interface."]));
  });
});

/*
 * What the pickers offer and what New Disk can make stood written out in the
 * panels, beside the lists in lib/ that say what is read and made. They are
 * taken from those lists.
 */
describe("what the panels offer", () => {
  it("the deck's picker takes the tapes the deck reads", () => {
    const { container } = render(<CassetteDeckPanel />);

    expect(container.querySelector('input[type="file"]')).toHaveAttribute("accept", CASSETTE_DECK_EXTENSIONS);
  });

  it("the deck's Load says which files those are, where it said .CAS alone", () => {
    render(<CassetteDeckPanel />);

    expect(screen.getByRole("button", { name: "Load" })).toHaveAttribute("title", "Load a tape file (.tzx, .tap, .cas, .uef, .csw, .wav, .ddp, .svi, .bin)");
  });

  it("every drive's picker takes the disk images a drive reads, and the panel says which to drop", () => {
    const { container } = render(<FloppyDrivePanel />);
    const pickers = [...container.querySelectorAll('input[type="file"]')];

    expect(pickers).toHaveLength(4);
    for (const picker of pickers) expect(picker).toHaveAttribute("accept", DRIVE_IMAGE_EXTENSIONS.join(","));
    expect(screen.getByText(`Drop ${DISK_IMAGE_EXTENSIONS.join("/")} files onto a drive`)).toBeInTheDocument();
    expect(screen.getByText("Drop .jv1/.jv3/.dmk/.dsk files onto a drive")).toBeInTheDocument();
  });

  it("New Disk offers the formats and track counts a blank disk can be made in, and no others", () => {
    render(<FloppyDrivePanel />);
    fireEvent.click(screen.getByRole("button", { name: "New Disk" }));
    const offered = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
      const options = screen.getAllByRole("option").map((option) => option.textContent);
      fireEvent.click(screen.getByRole("button", { name }));
      return options;
    };

    expect(offered("Disk format")).toEqual(BLANK_DISK_FORMATS.map((format) => format.toUpperCase()));
    expect(offered("Track count")).toEqual(BLANK_DISK_TRACKS.map(String));
  });
});

describe("the floppy drives", () => {
  /** A drive's row, by its number. */
  const slot = (drive: number) => screen.getByText(`Drive ${drive}:`).closest("div.flex.items-center")! as HTMLElement;

  it("loads the file chosen into that drive, in the format its name says", async () => {
    render(<FloppyDrivePanel />);

    fireEvent.change(slot(2).querySelector('input[type="file"]')!, { target: { files: [new File([JV3], "dos.jv3")] } });

    await waitFor(() => expect(told).toEqual([`disk 2 ${JV3.length} bytes as "jv3"`]));
    expect(within(slot(2)).getByText("dos.jv3")).toBeInTheDocument();
    expect(within(slot(0)).getByText("Empty")).toBeInTheDocument();
  });

  it("loads a file dropped on a drive into that drive", async () => {
    render(<FloppyDrivePanel />);

    fireEvent.drop(slot(1), { dataTransfer: { files: [new File([ONE_TRACK], "games.dsk")] } });

    // A .dsk is read by its content: no format is named.
    await waitFor(() => expect(told).toEqual(['disk 1 2560 bytes as ""']));
    expect(within(slot(1)).getByText("games.dsk")).toBeInTheDocument();
  });

  it("ejects a drive's disk: the machine is told, and the drive forgets its name", async () => {
    render(<FloppyDrivePanel />);
    fireEvent.change(slot(0).querySelector('input[type="file"]')!, { target: { files: [new File([ONE_TRACK], "dos.jv1")] } });
    await within(slot(0)).findByText("dos.jv1");
    // The machine reports the drive as loaded; Eject is offered only then.
    useDiskStore.getState().setDrives([{ drive: 0, track: 0, loaded: true, active: false }]);

    fireEvent.click(await within(slot(0)).findByRole("button", { name: "Eject" }));

    expect(told).toEqual(['disk 0 2560 bytes as "jv1"', "disk out of 0"]);
    expect(useDiskStore.getState().drives[0]!.fileName).toBeNull();
  });

  // The drive had Load and Eject: what a program wrote to its disk left with the disk.
  it("downloads a drive's disk as the machine holds it, under the name the drive shows", async () => {
    useActionsStore.setState({ onDiskSave: async (drive) => new Uint8Array([drive, 0xaa, 0x55]) });
    render(<FloppyDrivePanel />);
    fireEvent.change(slot(1).querySelector('input[type="file"]')!, { target: { files: [new File([ONE_TRACK], "work.jv1")] } });
    await within(slot(1)).findByText("work.jv1");
    useDiskStore.getState().setDrives([{ drive: 1, track: 0, loaded: true, active: false }]);

    fireEvent.click(await within(slot(1)).findByRole("button", { name: "Download" }));

    await waitFor(() => expect(downloads.map((download) => download.name)).toEqual(["work.jv1"]));
    expect(new Uint8Array(await downloads[0]!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 0xaa, 0x55]));
  });

  it("offers no download from a drive with no disk in it", () => {
    render(<FloppyDrivePanel />);

    expect(within(slot(0)).getByRole("button", { name: "Download" })).toBeDisabled();
  });

  it("leaves a drive empty when the file dropped on it is no disk", async () => {
    render(<FloppyDrivePanel />);

    fireEvent.drop(slot(1), { dataTransfer: { files: [fileOf("notes.txt", [7, 7, 7])] } });

    await waitFor(() => expect(useToastStore.getState().toasts.at(-1)?.message).toMatch(/^Could not load "notes\.txt": /));
    expect(told).toEqual([]);
    expect(within(slot(1)).getByText("Empty")).toBeInTheDocument();
  });

  it("puts a new blank disk in the first empty drive", async () => {
    render(<FloppyDrivePanel />);
    useDiskStore.getState().setDrives([{ drive: 0, track: 0, loaded: true, active: false }]);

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

    // Half see-through, as the IDE's other floating surfaces were: the panel under it showed through.
    it("is drawn on a solid box", () => {
      openDialog();

      expect(screen.getByRole("dialog", { name: "Create Blank Disk" }).className).toMatch(/(^|\s)bg-retro-navy(\s|$)/);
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
    useDiskStore.setState({ drives: [0, 1, 2, 3].map((drive) => ({ drive, track: 0, loaded: true, active: false, fileName: `disk${drive}.dsk` })) });

    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(told).toEqual([]);
    expect(useDiskStore.getState().drives.map((d) => d.fileName)).toEqual(["disk0.dsk", "disk1.dsk", "disk2.dsk", "disk3.dsk"]);
  });
});
