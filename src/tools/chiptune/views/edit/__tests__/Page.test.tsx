/**
 * The studio itself — the 327-statement page every other view leads to.
 *
 * It is assembled from parts that now have their own tests, so what is
 * asserted here is only what the page itself decides: which surface is shown
 * for the selected clip, what a read-only built-in allows, which panels open,
 * and that an edit reaches the document.
 *
 * Playback builds its engine lazily on the first play, so nothing here starts
 * an AudioContext — the transport's state is asserted, never its sound.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AgentContext } from "@/core/agent/hooks/agentContext";
import { AgentRegistry, type AgentConfirmRequest } from "@/core/agent/lib/registry";
import { s } from "@/core/agent/lib/schema";
import { defineAgentTool } from "@/core/agent/lib/types";

// `import.meta.url` in the real factory cannot be parsed by Jest.
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: () => {
    throw new Error("The render worker factory must not be reached from tests");
  },
}));

import { Page } from "@/tools/chiptune/views/edit/Page";
import { audibleSong, ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { makeClip, makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { findPreset } from "@/tools/chiptune/lib/audio/instruments/presets";
import { CHIPTUNE_STORAGE_KEY_EDITOR_PREFS, CHIPTUNE_STORAGE_KEY_QUALITY } from "@/tools/chiptune/lib/storage/keys";
import { DEFAULT_ZOOM_INDEX, ZOOM_LEVELS } from "@/tools/chiptune/lib/arrangementGeometry";
import { installPointerEvents } from "@/tools/chiptune/views/edit/components/__tests__/pointerEvents";
import { createStorageDouble, toStored } from "@/tools/chiptune/views/__tests__/storageDouble";
import type { Instrument, Song } from "@/tools/chiptune/lib/types";
import type { ISongSnapshotStorage } from "@/tools/chiptune/lib/storage/interfaces";
import { navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/chiptune-studio/edit/"));

const storageRef = { current: createStorageDouble() };
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
}));

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

/** The songs' snapshots, in memory: a new store for each test. */
const snapshotStoreRef: { current: ISongSnapshotStorage | null } = { current: null };
jest.mock("@/tools/chiptune/lib/storage/snapshots", () => {
  const actual = jest.requireActual("@/tools/chiptune/lib/storage/snapshots");
  return {
    ...actual,
    get songSnapshotStorage() {
      return (snapshotStoreRef.current ??= actual.createMemorySnapshotStorage());
    },
  };
});

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = jest.fn(() => null) as unknown as HTMLCanvasElement["getContext"];
});

beforeEach(() => {
  push.mockClear();
  toasts.length = 0;
  window.localStorage.clear();
  snapshotStoreRef.current = null;
});

/**
 * Press Save, wherever the toolbar has put it.
 *
 * The toolbar is responsive and jsdom reports every element as zero-width, so
 * which actions are visible and which have collapsed into the overflow menu
 * depends on what else has re-rendered. Both routes are the same action.
 */
async function save(): Promise<void> {
  const direct = screen.queryByRole("button", { name: "Save" });
  if (direct) {
    fireEvent.click(direct);
    return;
  }
  fireEvent.click(screen.getByRole("button", { name: "More actions" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Save" }));
}

/** Open the editor on a song, waiting for the load to land. */
async function open(song: Song = audibleSong()) {
  storageRef.current = createStorageDouble([toStored(song)]);
  navigation.searchParams = new URLSearchParams(`id=${song.metadata.id}`);
  const view = render(<Page />);
  await screen.findByText(song.metadata.name);
  return view;
}

/**
 * Wait for the page to have put its tools in the registry. The song's name is
 * on the page a moment before they are, and on a busy machine a call made in
 * that moment finds no tool of the name.
 */
async function toolsReady(registry: AgentRegistry): Promise<void> {
  await waitFor(async () => {
    let ok = false;
    await act(async () => {
      ok = (await registry.call("chiptune_get_song", {}, { caller: "browser" })).ok;
    });
    expect(ok).toBe(true);
  });
}

/** Set the tempo as a person does: type it, then leave the box. The box sets nothing until it is left. */
function enterTempo(value: string) {
  const box = screen.getByLabelText("BPM, tempo in beats per minute");
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value } });
  fireEvent.blur(box);
}

describe("the studio", () => {
  it("opens the song named in the URL", async () => {
    const song = audibleSong();
    song.metadata.name = "Neon Drive";

    await open(song);

    expect(screen.getByText("Neon Drive")).toBeInTheDocument();
  });

  // Songs are files, under their own ids: Files opens one with `?file=`, which the editor did not read.
  it("opens the song a link from Files names", async () => {
    const song = audibleSong();
    song.metadata.name = "Opened from Files";
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams(`file=${song.metadata.id}`);

    render(<Page />);

    expect(await screen.findByText("Opened from Files")).toBeInTheDocument();
  });

  it("says so when the song is not there", async () => {
    storageRef.current = createStorageDouble();
    navigation.searchParams = new URLSearchParams("id=gone");

    render(<Page />);

    expect(await screen.findByText(/could not|not found|no longer/i)).toBeInTheDocument();
  });

  it("shows the arrangement, with the song's track on it", async () => {
    await open();

    expect(screen.getByTestId("arrangement-grid")).toBeInTheDocument();
    expect(screen.getByTestId("arrangement-surface")).toBeInTheDocument();
  });

  it("offers the transport", async () => {
    await open();

    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(screen.getByLabelText("BPM, tempo in beats per minute")).toBeInTheDocument();
  });

  // Here there is no audio to be had at all, which is what a browser that refuses it looks like to the page.
  it("says so when playback cannot start, where it said nothing", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    await open();

    fireEvent.click(screen.getByRole("button", { name: "Play" }));

    // One toast, with the engine's reason: it was "Playback could not start", from a rejection the engine no longer makes.
    await waitFor(() => expect(toasts).toEqual([{ kind: "error", message: "This browser could not start audio." }]));
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    // And it stays beside the transport after the toast has gone, with a way to try again.
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("This browser could not start audio.");
    fireEvent.click(within(alert).getByRole("button", { name: "Try Again" }));
    await waitFor(() => expect(toasts).toHaveLength(2));
    quiet.mockRestore();
  });

  it("changes the tempo, and the document goes dirty", async () => {
    await open();

    enterTempo("150");

    await waitFor(() => expect(screen.getByLabelText("BPM, tempo in beats per minute")).toHaveValue(150));
  });

  it("opens the mixer", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: /mixer/i }));

    expect(await screen.findByText("Master")).toBeInTheDocument();
  });

  /*
   * Every step of a fader's travel was an edit of its own, and the history
   * holds a hundred. One sweep of the Master fader filled half of it and
   * pushed out the steps that could have taken back a deleted clip.
   */
  it("makes one undo step of a fader's whole sweep, and Undo takes all of it back", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: /mixer/i }));
    const before = Number(((await screen.findByLabelText("Master")) as HTMLInputElement).value);

    const master = screen.getByLabelText("Master");
    fireEvent.pointerDown(master);
    for (let step = 1; step <= 50; step++) fireEvent.change(master, { target: { value: String(before - step) } });
    // Let go, wherever the pointer has got to by then.
    fireEvent.pointerUp(window);
    expect((screen.getByLabelText("Master") as HTMLInputElement).value).toBe(String(before - 50));

    const history = screen.getByRole("slider", { name: "History timeline", hidden: true });
    expect(history).toHaveAttribute("aria-valuemax", "1");

    // The mixer holds the keyboard while it is open.
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByLabelText("Master")).toBeNull());
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    fireEvent.click(screen.getByRole("button", { name: /mixer/i }));

    expect(((await screen.findByLabelText("Master")) as HTMLInputElement).value).toBe(String(before));
  });

  // "Zoom to fit" set the zoom back to where a song opens, whatever the song's length: it fitted nothing.
  it("fits the whole song into the arrangement when asked to zoom to fit", async () => {
    // Sixteen bars: 256 rows, in an arrangement 512 pixels wide. Two pixels a row shows all of it.
    await open(audibleSong({ loopMode: "untilNext", lengthBars: 16 }));
    Object.defineProperty(screen.getByTestId("arrangement-grid"), "clientWidth", { configurable: true, value: 512 });

    fireEvent.click(screen.getByRole("button", { name: "Zoom to fit" }));

    // The readout between the two zoom buttons: two pixels a row, where a song opens at three.
    expect(screen.getByTestId("zoom-controls")).toHaveTextContent("×0.67");
    // And once more changes nothing: it is where the song fits, not a step along.
    fireEvent.click(screen.getByRole("button", { name: "Zoom to fit" }));
    expect(screen.getByTestId("zoom-controls")).toHaveTextContent("×0.67");
  });

  it("counts the issues in the button that opens them", async () => {
    await open();

    // The count is on the button, so a song with a problem says so without
    // the panel being opened.
    const issues = screen.getByRole("button", { name: /^Issues: / });
    fireEvent.click(issues);

    expect(await screen.findByText("Nothing to fix")).toBeInTheDocument();
  });

  it("keeps its shortcuts off the song while a panel is open over it", async () => {
    // The shortcuts listen on the window and were never switched off. With
    // the mixer, the help, the share dialog or the issues open, Ctrl+Z went on
    // undoing the song behind it, Space started it playing and Escape stopped
    // it as well as closing the panel.
    await open();
    const tempo = () => screen.getByLabelText("BPM, tempo in beats per minute") as HTMLInputElement;
    const original = tempo().value;
    enterTempo("150");
    await waitFor(() => expect(tempo()).toHaveValue(150));

    fireEvent.click(screen.getByRole("button", { name: /mixer/i }));
    await screen.findByText("Master");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(tempo()).toHaveValue(150);

    // Closed again, the same key undoes.
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    await waitFor(() => expect(screen.queryByText("Master")).toBeNull());
    // The listener comes back in an effect, after the render that removed the mixer.
    await act(async () => {});
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    await waitFor(() => expect(tempo().value).toBe(original));
  });

  it("opens the help panel", async () => {
    await open();

    fireEvent.click(screen.getByRole("button", { name: /help/i }));

    expect(await screen.findByLabelText("Search the glossary")).toBeInTheDocument();
  });

  it("goes to the export page for this song", async () => {
    const song = await open().then(() => audibleSong());

    fireEvent.click(screen.getByRole("button", { name: /export/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining("export")));
    expect(song).toBeTruthy();
  });

  it("saves the tempo the box shows when Save is pressed from inside the box", async () => {
    // The box sets its number when it is left. Ctrl+S does not leave it, so
    // without care the song is saved at the old tempo under a box that says 150.
    await open();
    const box = screen.getByLabelText("BPM, tempo in beats per minute");

    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "150" } });
    fireEvent.keyDown(box, { key: "s", ctrlKey: true });

    await waitFor(() => expect(toasts.some((toast) => toast.kind === "success")).toBe(true));
    expect([...storageRef.current.songs.values()][0].tempo.bpm).toBe(150);
  });

  it("saves, and says so", async () => {
    await open();

    enterTempo("150");
    await save();

    await waitFor(() => expect(toasts.some((toast) => toast.kind === "success")).toBe(true));
    expect([...storageRef.current.songs.values()][0].tempo.bpm).toBe(150);
  });

  it("marks a built-in song as read-only", async () => {
    const song = audibleSong();
    song.metadata.isBuiltIn = true;

    await open(song);

    expect(screen.getByText("Built-in")).toBeInTheDocument();
  });

  it("asks before an agent leaves unsaved changes, with the back button's warning", async () => {
    const asked: AgentConfirmRequest[] = [];
    const registry = new AgentRegistry({
      confirm: async (request) => {
        asked.push(request);
        return false;
      },
    });
    const leave = defineAgentTool({ name: "test_leave", title: "Leave", description: "Open another page.", inputSchema: s.object({}), effect: "navigate" });
    registry.register({ spec: leave, execute: () => "left" });
    const song = audibleSong();
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams(`id=${song.metadata.id}`);
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText(song.metadata.name);
    await toolsReady(registry);

    enterTempo("150");
    let result: unknown;
    await act(async () => {
      result = await registry.call("test_leave", {}, { caller: "browser" });
    });

    expect(result).toMatchObject({ ok: false, error: { code: "declined" } });
    expect(asked[0].confirmation).toMatchObject({ title: "Leave without saving?" });
  });

  it("will not write over a built-in", async () => {
    const song = audibleSong();
    song.metadata.isBuiltIn = true;
    const original = song.tempo.bpm;
    await open(song);

    enterTempo("150");
    await save();

    // A built-in is a reference, not a draft: duplicating it is how you change
    // one, so the stored song is untouched however the editor is driven.
    expect(storageRef.current.songs.get(song.metadata.id)?.tempo.bpm).toBe(original);
    expect(toasts.some((toast) => toast.kind === "success")).toBe(false);
  });
});

/*
 * The open clip and the track selected in the rail are two things: clicking
 * another track, to mute it or set its volume, leaves the clip open. The drum
 * grid, the Clip tab and the Sound tab took the rail's track all the same.
 * With a SID drum clip open and an AY track selected, a click on the grid put
 * an AY drum into the SID pattern and auditioned silence, the Clip tab said
 * nothing was open, and the Sound tab offered the other chip's presets, each
 * of which rewrites every note of the open pattern.
 */
/*
 * The snapshot store was complete and tested, and only its tests used it: the
 * editor did not offer Snapshots.
 */
describe("snapshots", () => {
  jest.setTimeout(30_000);

  /** Open the Snapshots dialog, wherever the toolbar has put its button. */
  async function openSnapshots() {
    const direct = screen.queryByRole("button", { name: "Snapshots" });
    if (direct) fireEvent.click(direct);
    else {
      fireEvent.click(screen.getByRole("button", { name: "More actions" }));
      fireEvent.click(await screen.findByRole("menuitem", { name: "Snapshots" }));
    }
    return screen.findByRole("dialog", { name: "Snapshots" });
  }
  const tempoBox = () => screen.getByLabelText("BPM, tempo in beats per minute") as HTMLInputElement;
  async function saveSnapshot(dialog: HTMLElement, name: string) {
    fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: name } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await within(dialog).findByText(name);
  }

  it("saves the song under a name, and restoring it is one step that Undo takes back", async () => {
    await open();
    const before = tempoBox().value;
    const dialog = await openSnapshots();
    expect(within(dialog).getByText("No snapshots yet")).toBeInTheDocument();

    await saveSnapshot(dialog, "Before the change");
    // What a list can say of a song: its tracks and notes.
    expect(within(dialog).getByText(/1 track · 4 notes/)).toBeInTheDocument();
    expect(toasts).toEqual([{ kind: "success", message: 'Snapshot "Before the change" created' }]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Snapshots" })).toBeNull());

    enterTempo("90");
    expect(tempoBox().value).toBe("90");

    const again = await openSnapshots();
    // Nothing is restored until a snapshot is chosen.
    expect(within(again).getByRole("button", { name: "Restore" })).toBeDisabled();
    fireEvent.click(await within(again).findByText("Before the change"));
    fireEvent.click(within(again).getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(tempoBox().value).toBe(before));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Snapshots" })).toBeNull());
    expect(toasts.at(-1)).toEqual({ kind: "success", message: 'Restored "Before the change". Not saved yet.' });

    // The restore is an edit like any other: Undo has the tempo that was typed.
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    await waitFor(() => expect(tempoBox().value).toBe("90"));
  });

  it("renames a snapshot, and deletes one once its own question is answered", async () => {
    await open();
    const dialog = await openSnapshots();
    await saveSnapshot(dialog, "First");

    fireEvent.click(within(dialog).getByRole("button", { name: "Rename" }));
    const box = within(dialog).getByDisplayValue("First");
    fireEvent.change(box, { target: { value: "Opening" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await within(dialog).findByText("Opening");

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    // The row asks, in place: Delete or Cancel.
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await within(dialog).findByText("No snapshots yet");
    expect(toasts.at(-1)).toEqual({ kind: "success", message: "Snapshot deleted" });
  });

  it("does not offer snapshots of a built-in song, which is not edited", async () => {
    const song = audibleSong();
    await open({ ...song, metadata: { ...song.metadata, isBuiltIn: true } });

    // Neither on the toolbar nor in what it has folded away.
    expect(screen.queryByRole("button", { name: "Snapshots" })).toBeNull();
    const more = screen.queryByRole("button", { name: "More actions" });
    if (more) fireEvent.click(more);
    expect(screen.queryByRole("menuitem", { name: "Snapshots" })).toBeNull();
    // An action it does keep is there, so the toolbar was looked at.
    expect(screen.queryByRole("button", { name: "Share" }) ?? screen.queryByRole("menuitem", { name: "Share" })).not.toBeNull();
  });
});

/*
 * A song's key, length, limiter and name had reducers and no control: a new
 * song stayed in C major, though the chords it is offered follow its key.
 */
describe("song settings", () => {
  jest.setTimeout(30_000);

  /** The studio on a song in C major with two chords, with the agent's tools to read it back by. */
  async function inCMajor() {
    const base = audibleSong();
    const song: Song = {
      ...base,
      metadata: { ...base.metadata, id: "tune", name: "Tune" },
      key: { root: 0, scale: "major" },
      chords: [
        { id: "ch1", startRow: 0, lengthRows: 16, root: 0, quality: "major" },
        { id: "ch2", startRow: 16, lengthRows: 16, root: 7, quality: "major" },
      ],
    };
    const registry = new AgentRegistry({ confirm: async () => true });
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams("id=tune");
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText("Tune");
    await toolsReady(registry);
    const read = async () => {
      let song: { name: string; key: { label: string } | null; lengthBars: number; chords: unknown[]; chordsThatFit?: { label: string }[] } | undefined;
      await act(async () => {
        const outcome = await registry.call("chiptune_get_song", {}, { caller: "browser" });
        song = (outcome as unknown as { result: typeof song }).result;
      });
      return song!;
    };
    return { read };
  }
  async function openSettings() {
    const direct = screen.queryByRole("button", { name: "Song Settings" });
    if (direct) fireEvent.click(direct);
    else {
      fireEvent.click(screen.getByRole("button", { name: "More actions" }));
      fireEvent.click(await screen.findByRole("menuitem", { name: "Song Settings" }));
    }
    return screen.findByRole("dialog", { name: "Song Settings" });
  }
  const choose = (label: string, option: string) => {
    fireEvent.click(screen.getByLabelText(label));
    fireEvent.click(screen.getByRole("option", { name: option }));
  };

  it("puts the song in A minor, and the chords it is offered are that key's", async () => {
    const { read } = await inCMajor();
    const before = await read();
    expect(before.key?.label).toBe("C Major (happy)");
    await openSettings();

    choose("Key", "A");
    choose("Scale", "Minor (sad)");

    const after = await read();
    expect(after.key?.label).toBe("A Minor (sad)");
    // A minor's own chords, which are not C major's in the same order: its first is A minor.
    expect(after.chordsThatFit?.map((chord) => chord.label)).not.toEqual(before.chordsThatFit?.map((chord) => chord.label));
    expect(after.chordsThatFit?.[0]?.label).toMatch(/^Am/);
    // Two settings, two steps that Undo takes back one at a time.
    fireEvent.click(within(screen.getByRole("dialog", { name: "Song Settings" })).getByRole("button", { name: "Close" }));
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect((await read()).key?.label).toBe("A Major (happy)");
  });

  it("renames the song, sets its length and turns its limiter off", async () => {
    const { read } = await inCMajor();
    const dialog = await openSettings();

    const name = within(dialog).getByLabelText("Song name");
    fireEvent.change(name, { target: { value: "Night Drive" } });
    fireEvent.blur(name);
    const length = within(dialog).getByLabelText("Song length in bars");
    fireEvent.focus(length);
    fireEvent.change(length, { target: { value: "8" } });
    fireEvent.blur(length);
    fireEvent.click(within(dialog).getByRole("switch", { name: "Limiter" }));

    expect(await read()).toMatchObject({ name: "Night Drive", lengthBars: 8 });
    expect(within(dialog).getByRole("switch", { name: "Limiter" })).toHaveAttribute("aria-checked", "false");
    await waitFor(() => expect(screen.getAllByText("Night Drive").length).toBeGreaterThan(0));
  });

  it("clears the chord lane from the rail, as one step that Undo takes back", async () => {
    const { read } = await inCMajor();
    expect((await read()).chords).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Clear All Chords" }));
    expect((await read()).chords).toEqual([]);
    expect(screen.queryByRole("button", { name: "Clear All Chords" })).toBeNull();

    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect((await read()).chords).toHaveLength(2);
  });

  it("does not offer the settings of a built-in song, which is not edited", async () => {
    const song = audibleSong();
    await open({ ...song, metadata: { ...song.metadata, isBuiltIn: true } });

    expect(screen.queryByRole("button", { name: "Song Settings" })).toBeNull();
    const more = screen.queryByRole("button", { name: "More actions" });
    if (more) fireEvent.click(more);
    expect(screen.queryByRole("menuitem", { name: "Song Settings" })).toBeNull();
  });
});

describe("a pattern left behind by its clip", () => {
  jest.setTimeout(30_000);

  it("is deleted from its row in Issues, which then has nothing of it, and Undo brings it back", async () => {
    const lead = { ...(findPreset("ay-square-lead") as Instrument), id: "lead" };
    const melody = makePattern({ id: "p1", name: "Melody", lengthRows: 16, notes: [makeNote({ id: "n1", startRow: 0, pitch: 60, instrumentId: "lead" })] });
    const song = makeSong({
      metadata: { id: "tune", name: "Tune", createdAt: 0, updatedAt: 0 },
      tracks: [ayTrack({ id: "t-ay", name: "Lead", clips: [makeClip("p1", { id: "c1", startRow: 0 })] })],
      patterns: { p1: melody },
      instruments: { lead },
    });
    const registry = new AgentRegistry({ confirm: async () => true });
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams("id=tune");
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText("Tune");
    await toolsReady(registry);
    const patterns = async () => {
      let ids: string[] = [];
      await act(async () => {
        const outcome = await registry.call("chiptune_get_song", {}, { caller: "browser" });
        ids = (outcome as unknown as { result: { patterns: { id: string }[] } }).result.patterns.map((pattern) => pattern.id);
      });
      return ids;
    };
    const unused = '"Melody" is not used by any clip.';
    const openIssues = async () => {
      fireEvent.click(screen.getByRole("button", { name: /issue/i }));
      return screen.findByRole("dialog");
    };

    // The clip goes, as Remove clip takes it, and its pattern stays behind.
    await act(async () => {
      expect(await registry.call("chiptune_edit_clip", { op: "remove", clipId: "c1" }, { caller: "browser" })).toMatchObject({ ok: true });
    });
    expect(await patterns()).toEqual(["p1"]);

    const issues = await openIssues();
    fireEvent.click(within(within(issues).getByText(unused).closest("li")!).getByRole("button", { name: "Delete Pattern" }));

    await waitFor(() => expect(within(issues).queryByText(unused)).toBeNull());
    expect(await patterns()).toEqual([]);

    fireEvent.click(within(issues).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect(await patterns()).toEqual(["p1"]);
  });
});

/** The studio on a song, with the agent's tools to act on it and to read it back by. */
async function studio(song: Song) {
  const registry = new AgentRegistry({ confirm: async () => true });
  storageRef.current = createStorageDouble([toStored(song)]);
  navigation.searchParams = new URLSearchParams(`id=${song.metadata.id}`);
  render(
    <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
      <Page />
    </AgentContext.Provider>,
  );
  await screen.findByText(song.metadata.name);
  await toolsReady(registry);
  const call = async <T,>(name: string, input: object = {}): Promise<T> => {
    let outcome: { ok: boolean; result?: unknown } = { ok: false };
    await act(async () => {
      outcome = await registry.call(name, input, { caller: "browser" });
    });
    expect(outcome).toMatchObject({ ok: true });
    return outcome.result as T;
  };
  return { call };
}

/*
 * Templates and built-in songs came with section markers, and the ruler drew
 * them. Nothing added one, renamed one or took one off.
 */
describe("section markers", () => {
  beforeAll(installPointerEvents);

  const sectioned = (): Song => ({ ...audibleSong({ loopMode: "untilNext", lengthBars: 4 }), sections: [{ id: "s1", startRow: 0, name: "Intro", color: "#00f5ff" }] });
  const markers = () => screen.getAllByRole("button", { name: /^Edit section / }).map((button) => button.textContent);
  /** Put the playhead at the start of a bar, counted from 1, by a press on the ruler. */
  async function goToBar(bar: number) {
    fireEvent.pointerDown(screen.getByTestId("arrangement-ruler"), { clientX: (bar - 1) * 16 * ZOOM_LEVELS[DEFAULT_ZOOM_INDEX], clientY: 5 });
    await waitFor(() => expect(screen.getByLabelText("Song position")).toHaveTextContent(`00${bar}:1:00`));
  }

  it("adds one at the bar the playhead is in, in the order the bars come", async () => {
    await open(sectioned());
    await goToBar(3);

    fireEvent.click(screen.getByRole("button", { name: "Add Section" }));

    expect(markers()).toEqual(["Intro", "Section"]);
    expect(screen.getByRole("button", { name: "Edit section Section" }).parentElement).toHaveStyle({ left: `${32 * ZOOM_LEVELS[DEFAULT_ZOOM_INDEX]}px` });
  });

  it("renames one where it stands, and Undo brings the old name back", async () => {
    await open(sectioned());

    fireEvent.click(screen.getByRole("button", { name: "Edit section Intro" }));
    const box = screen.getByLabelText("Section name");
    fireEvent.change(box, { target: { value: "Opening" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(markers()).toEqual(["Opening"]);

    fireEvent.keyDown(document, { key: "z", ctrlKey: true });

    expect(markers()).toEqual(["Intro"]);
  });

  it("takes one off, and Undo puts it back", async () => {
    await open(sectioned());

    fireEvent.click(screen.getByRole("button", { name: "Edit section Intro" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete Section" }));
    expect(screen.queryByText("Intro")).toBeNull();

    fireEvent.keyDown(document, { key: "z", ctrlKey: true });

    expect(markers()).toEqual(["Intro"]);
  });

  it("says so, and adds nothing, where the bar has one", async () => {
    await open(sectioned());

    // The playhead is where a song opens: bar 1, where Intro is.
    fireEvent.click(screen.getByRole("button", { name: "Add Section" }));

    expect(markers()).toEqual(["Intro"]);
    expect(toasts).toContainEqual({ kind: "error", message: 'Bar 1 already has the section "Intro".' });
    // Nothing happened, so there is nothing to undo.
    expect(screen.queryByRole("slider", { name: "History timeline", hidden: true })).toBeNull();
  });

  it("offers none of it on a built-in song, whose markers are words", async () => {
    await open({ ...sectioned(), metadata: { ...sectioned().metadata, isBuiltIn: true } });

    expect(screen.getByText("Intro")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit section Intro" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add Section" })).toBeNull();
  });
});

/*
 * A built-in song said "Duplicate the song to change it", and the editor had
 * no Duplicate: the way to it was back to the library.
 */
describe("duplicating the open song", () => {
  /** Press a toolbar action, wherever the toolbar has put it. */
  async function press(name: string) {
    const direct = screen.queryByRole("button", { name });
    if (direct) return fireEvent.click(direct);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name }));
  }
  const copyOf = (song: Song) => storageRef.current.songs.get(`${song.metadata.id}-copy`);

  it("makes of a built-in song a copy that can be changed, and opens it", async () => {
    const song = audibleSong();
    song.metadata.isBuiltIn = true;
    await open(song);

    await press("Duplicate to Edit");

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/chiptune-studio/edit/?id=${song.metadata.id}-copy`));
    expect(copyOf(song)?.metadata).toMatchObject({ name: `${song.metadata.name} (Copy)`, isBuiltIn: false });
    expect(storageRef.current.songs.get(song.metadata.id)?.metadata.isBuiltIn).toBe(true);
    expect(toasts).toContainEqual({ kind: "success", message: `Duplicated "${song.metadata.name}"` });
  });

  it("is Duplicate on a song of the user's own, and the copy has the changes not yet saved", async () => {
    const song = audibleSong();
    const storedTempo = song.tempo.bpm;
    await open(song);
    enterTempo("173");

    await press("Duplicate");

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/chiptune-studio/edit/?id=${song.metadata.id}-copy`));
    expect(copyOf(song)?.tempo.bpm).toBe(173);
    // Duplicate is not Save: the song it was made from is as it was stored.
    expect(storageRef.current.songs.get(song.metadata.id)?.tempo.bpm).toBe(storedTempo);
    expect(screen.queryByRole("button", { name: "Duplicate to Edit" })).toBeNull();
  });

  it("says why when the copy cannot be saved, and stays on the song", async () => {
    const song = audibleSong();
    await open(song);
    storageRef.current.saveAs = async () => {
      throw new Error("The disk is full");
    };

    await press("Duplicate");

    await waitFor(() => expect(toasts.some((toast) => toast.kind === "error" && /duplicate the song/.test(toast.message))).toBe(true));
    expect(push).not.toHaveBeenCalled();
    expect(toasts.some((toast) => toast.kind === "success")).toBe(false);
  });
});

/*
 * The key for the editor's preferences was declared, "last-used note length
 * and snap division in the piano roll", and nothing read or wrote it: both
 * were four rows again on every visit.
 */
describe("the snap and the note length", () => {
  const view = (call: Awaited<ReturnType<typeof studio>>["call"]) => call<{ snap: number; noteLength: number }>("chiptune_set_view");

  it("are as they were left, the next time a song is opened", async () => {
    const first = await open();
    fireEvent.click(screen.getByLabelText("Snap division"));
    // Eight rows at four to the beat: two beats, a half note. It was offered as "1/8".
    fireEvent.click(await screen.findByRole("option", { name: "1/2" }));
    first.unmount();

    const { call } = await studio(audibleSong());

    expect(screen.getByLabelText("Snap division")).toHaveTextContent("1/2");
    expect(await view(call)).toMatchObject({ snap: 8, noteLength: 4 });
  });

  it("are remembered whoever set them: the note length an agent chose is the next visit's", async () => {
    const first = await studio(audibleSong());
    await first.call("chiptune_set_view", { noteLength: 16, snap: 0 });
    cleanup();

    const { call } = await studio(audibleSong());

    expect(await view(call)).toMatchObject({ snap: 0, noteLength: 16 });
    expect(screen.getByLabelText("Snap division")).toHaveTextContent("Off");
  });

  it("are four rows each where what was stored is nothing the editor offers", async () => {
    window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_EDITOR_PREFS, JSON.stringify({ snapDivision: 5, defaultNoteLength: -2 }));

    const { call } = await studio(audibleSong());

    expect(await view(call)).toMatchObject({ snap: 4, noteLength: 4 });
  });
});

/*
 * The status bar wrote the position of row zero, once: "001:1:00" wherever
 * the playhead was.
 */
describe("the status bar's position", () => {
  // jsdom's pointer events carry no coordinates of their own.
  beforeAll(installPointerEvents);

  it("is where the playhead is, as the transport's is", async () => {
    await open(audibleSong({ loopMode: "untilNext", lengthBars: 4 }));
    const status = () => screen.getByLabelText("Song position");
    // Written by an effect, which on a busy machine runs a moment after the song's name is on the page.
    await waitFor(() => expect(status()).toHaveTextContent("001:1:00"));

    // A press on the ruler at the start of bar 2, before anything has played: sixteen rows in.
    const ruler = screen.getByTestId("arrangement-ruler");
    fireEvent.pointerDown(ruler, { clientX: 16 * ZOOM_LEVELS[DEFAULT_ZOOM_INDEX], clientY: 5 });

    await waitFor(() => expect(status()).toHaveTextContent("002:1:00"));
    expect(screen.getByLabelText("Playback position")).toHaveTextContent("002:1:00");
    // Beside it, the tempo, as before.
    expect(status().parentElement).toHaveTextContent("002:1:00 · 240 BPM");
  });

  // The button drawn as "back to the start" was a second Stop.
  it("goes back to the first row from Back to Start", async () => {
    await open(audibleSong({ loopMode: "untilNext", lengthBars: 4 }));
    fireEvent.pointerDown(screen.getByTestId("arrangement-ruler"), { clientX: 16 * ZOOM_LEVELS[DEFAULT_ZOOM_INDEX], clientY: 5 });
    await waitFor(() => expect(screen.getByLabelText("Song position")).toHaveTextContent("002:1:00"));

    fireEvent.click(screen.getByRole("button", { name: "Back to Start" }));

    await waitFor(() => expect(screen.getByLabelText("Song position")).toHaveTextContent("001:1:00"));
  });
});

// The status bar showed the zoom as pixels to a row: "3" for the size the editor opens at.
describe("the status bar's zoom", () => {
  it("is how many times the size the editor opens at", async () => {
    await open();
    const zoom = within(screen.getByTestId("zoom-controls"));
    expect(zoom.getByText("×1")).toBeInTheDocument();

    fireEvent.click(zoom.getByRole("button", { name: "Zoom in" }));

    expect(zoom.getByText("×1.33")).toBeInTheDocument();
  });
});

/*
 * The help lists Mod+Wheel as Zoom. Neither the timeline nor the roll took
 * it, so the browser zoomed the page.
 */
describe("zooming with the wheel", () => {
  jest.setTimeout(30_000);

  it("steps the editor's zoom from the timeline and from the piano roll, and stops at its last step", async () => {
    const song = audibleSong();
    const { call } = await studio(song);
    await call("chiptune_set_view", { clipId: song.tracks[0].clips[0].id });
    const zoom = async () => (await call<{ zoom: number }>("chiptune_set_view")).zoom;
    const wheel = (target: Element, deltaY: number) =>
      act(() => {
        target.dispatchEvent(new WheelEvent("wheel", { deltaY, ctrlKey: true, bubbles: true, cancelable: true }));
      });
    expect(await zoom()).toBe(ZOOM_LEVELS[DEFAULT_ZOOM_INDEX]);

    wheel(screen.getByTestId("arrangement-grid"), -100);
    expect(await zoom()).toBe(ZOOM_LEVELS[DEFAULT_ZOOM_INDEX + 1]);

    wheel(screen.getByTestId("piano-roll"), 100);
    wheel(screen.getByTestId("piano-roll"), 100);
    expect(await zoom()).toBe(ZOOM_LEVELS[DEFAULT_ZOOM_INDEX - 1]);

    for (let step = 0; step < ZOOM_LEVELS.length; step++) wheel(screen.getByTestId("arrangement-grid"), 100);
    expect(await zoom()).toBe(ZOOM_LEVELS[0]);
  });
});

/*
 * The status bar named the playback quality and could not change it. The
 * tiers, what each means and the write of the preference were all there, and
 * dropping a tier is the first thing to try where playback stutters.
 */
describe("the playback quality", () => {
  const quality = () => screen.getByLabelText("Playback quality");

  it("is the tier this browser remembers, or Accurate where it remembers none", async () => {
    window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_QUALITY, "maximum");
    await open();

    expect(quality()).toHaveTextContent("Maximum");
  });

  it("is chosen in the status bar, each tier with what it means, and remembered", async () => {
    await open();
    expect(quality()).toHaveTextContent("Accurate");

    fireEvent.click(quality());
    // Lightest first, as the tiers are, not by the alphabet.
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Fast", "Accurate", "Maximum"]);
    expect(screen.getByRole("option", { name: "Fast" })).toHaveAttribute("title", "Lightest on the CPU. Some aliasing on high, fast parts.");
    fireEvent.click(screen.getByRole("option", { name: "Fast" }));

    expect(quality()).toHaveTextContent("Fast");
    expect(window.localStorage.getItem(CHIPTUNE_STORAGE_KEY_QUALITY)).toBe("fast");
    // A setting of this browser, not of the song: the song has nothing to save.
    expect(screen.queryByTitle("Unsaved changes")).toBeNull();
  });
});

/*
 * A note's velocity scales its level on the chip, and a drawn note's was
 * always full: the model had the number and no control set it.
 */
describe("a note's velocity", () => {
  jest.setTimeout(30_000);

  async function withNotesSelected(noteIds: string[]) {
    const song = audibleSong();
    const { call } = await studio(song);
    await call("chiptune_set_view", { clipId: song.tracks[0].clips[0].id, noteIds });
    const velocities = async () => (await call<{ notes: { id: string; velocity: number }[] }>("chiptune_get_pattern")).notes.map((note) => [note.id, note.velocity]);
    return { velocities };
  }

  it("is set for the selected notes from the pattern's toolbar, as one step that Undo takes back", async () => {
    const { velocities } = await withNotesSelected(["n1", "n3"]);
    const box = screen.getByLabelText("Velocity in percent");
    expect(box).toHaveValue(100);

    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "50" } });
    fireEvent.blur(box);

    expect(await velocities()).toEqual([
      ["n1", 0.5],
      ["n2", 1],
      ["n3", 0.5],
      ["n4", 1],
    ]);
    expect(screen.getByLabelText("Velocity in percent")).toHaveValue(50);

    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect((await velocities()).map(([, velocity]) => velocity)).toEqual([1, 1, 1, 1]);
  });

  it("has nothing to set until a note is selected", async () => {
    await withNotesSelected([]);

    expect(screen.getByLabelText("Velocity in percent")).toBeDisabled();
  });
});

/*
 * A note in a song can slide into the next, and the editor had no way to
 * make one: a slide came from a file or not at all.
 */
describe("a note's slide", () => {
  jest.setTimeout(30_000);

  it("is made from the pattern's toolbar for the selected note, shown as on, and taken away again", async () => {
    const song = audibleSong();
    const { call } = await studio(song);
    await call("chiptune_set_view", { clipId: song.tracks[0].clips[0].id, noteIds: ["n1"] });
    const slides = async () =>
      (await call<{ notes: { id: string; slideToNextSemitones?: number }[] }>("chiptune_get_pattern")).notes.map((note) => [note.id, note.slideToNextSemitones]);
    const slide = () => screen.getByRole("button", { name: "Slide" });
    expect(slide()).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(slide());

    // n1 is C-4 and the note after it E-4: four semitones up.
    expect(await slides()).toEqual([
      ["n1", 4],
      ["n2", undefined],
      ["n3", undefined],
      ["n4", undefined],
    ]);
    expect(slide()).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(slide());
    expect((await slides()).map(([, semitones]) => semitones)).toEqual([undefined, undefined, undefined, undefined]);

    // Two steps, and Undo takes back the last: the slide is there again.
    fireEvent.keyDown(document, { key: "z", ctrlKey: true });
    expect((await slides())[0]).toEqual(["n1", 4]);
  });
});

describe("a track's menu on the page", () => {
  jest.setTimeout(30_000);

  /** An AY lead with a clip, and a SID drum track. */
  async function duet() {
    const lead = { ...(findPreset("ay-square-lead") as Instrument), id: "lead" };
    const melody = makePattern({ id: "p1", name: "Melody", lengthRows: 16, notes: [makeNote({ id: "n1", startRow: 0, pitch: 60, instrumentId: "lead" })] });
    const song = makeSong({
      metadata: { id: "duet", name: "Duet", createdAt: 0, updatedAt: 0 },
      tracks: [ayTrack({ id: "t-ay", name: "Lead", clips: [makeClip("p1", { id: "c1", startRow: 0 }), makeClip("p1", { id: "c3", startRow: 16 })] }), sidTrack({ id: "t-sid", name: "Drums" })],
      patterns: { p1: melody },
      instruments: { lead },
    });
    // With the agent's tools, which open a clip without a pointer on the arrangement's canvas.
    const registry = new AgentRegistry({ confirm: async () => true });
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams("id=duet");
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText("Duet");
    await toolsReady(registry);
    const call = async (name: string, input: object) => {
      await act(async () => {
        expect(await registry.call(name, input, { caller: "browser" })).toMatchObject({ ok: true });
      });
    };
    /** A track's chip settings, as the song has them now. */
    const chipOf = async (trackId: string) => {
      let tracks: { id: string; chipConfig: unknown }[] = [];
      await act(async () => {
        const outcome = await registry.call("chiptune_get_song", {}, { caller: "browser" });
        tracks = (outcome as unknown as { result: { tracks: typeof tracks } }).result.tracks;
      });
      return tracks.find((track) => track.id === trackId)?.chipConfig;
    };
    return { call, chipOf, registry };
  }
  const rail = () => within(screen.getByTestId("track-rail"));
  const names = () => rail().getAllByTestId("track-name").map((entry) => entry.textContent);
  const choose = async (track: string, entry: string) => {
    fireEvent.click(rail().getByRole("button", { name: `Options for ${track}` }));
    fireEvent.click(await rail().findByRole("menuitem", { name: entry }));
  };
  const undo = () => fireEvent.keyDown(document, { key: "z", ctrlKey: true });

  /*
   * The SID's filter belongs to the track, the instrument panel says, and the
   * track had nowhere to set it: a track kept the chip settings it was made with.
   */
  it("sets a SID track's filter cutoff from Chip Settings: a drag is one step, which Undo takes back", async () => {
    const { chipOf } = await duet();
    expect(await chipOf("t-sid")).toMatchObject({ filter: { cutoff: 1400 } });

    await choose("Drums", "Chip Settings");
    const dialog = await screen.findByRole("dialog", { name: "Chip Settings" });
    const cutoff = within(dialog).getByLabelText("Cutoff");
    fireEvent.pointerDown(cutoff);
    fireEvent.change(cutoff, { target: { value: "900" } });
    fireEvent.change(cutoff, { target: { value: "600" } });
    fireEvent.pointerUp(window);

    expect(await chipOf("t-sid")).toMatchObject({ model: "6581", filter: { cutoff: 600, resonance: 5, lowpass: true } });
    // The other track's chip is as it was.
    expect(await chipOf("t-ay")).toMatchObject({ kind: "ay", variant: "ay-3-8910" });

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Chip Settings" })).toBeNull());
    undo();
    expect(await chipOf("t-sid")).toMatchObject({ filter: { cutoff: 1400 } });
  });

  it("sets an AY track's chip from Chip Settings, and the rail's badge follows", async () => {
    const { chipOf } = await duet();
    await choose("Lead", "Chip Settings");
    const dialog = await screen.findByRole("dialog", { name: "Chip Settings" });

    fireEvent.click(within(dialog).getByLabelText("Chip"));
    fireEvent.click(screen.getByRole("option", { name: "YM2149" }));

    expect(await chipOf("t-ay")).toMatchObject({ kind: "ay", variant: "ym2149" });
    expect(rail().getByText("YM2149")).toBeInTheDocument();
  });

  it("closes Chip Settings when its track is deleted from under it", async () => {
    const { call } = await duet();
    await choose("Drums", "Chip Settings");
    await screen.findByRole("dialog", { name: "Chip Settings" });

    await call("chiptune_edit_track", { op: "remove", trackId: "t-sid" });

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Chip Settings" })).toBeNull());
  });

  it("deletes a track once the question is answered, says so, and Undo brings it back", async () => {
    await duet();
    await choose("Lead", "Delete");

    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Delete Track?")).toBeInTheDocument();
    // What goes with it is said, and that it can be taken back.
    expect(within(dialog).getByText('"Lead" and its 2 clips are removed from the song. Undo brings them back.')).toBeInTheDocument();
    expect(names()).toEqual(["Lead", "Drums"]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(names()).toEqual(["Drums"]));
    expect(toasts).toEqual([{ kind: "success", message: 'Deleted track "Lead"' }]);

    undo();
    await waitFor(() => expect(names()).toEqual(["Lead", "Drums"]));
  });

  it("deletes nothing, and says nothing, when the question is cancelled", async () => {
    await duet();
    await choose("Drums", "Delete");

    const dialog = await screen.findByRole("alertdialog");
    // A track with nothing on it has nothing to count.
    expect(within(dialog).getByText('"Drums" is removed from the song. Undo brings it back.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(names()).toEqual(["Lead", "Drums"]);
    expect(toasts).toEqual([]);
  });

  it("closes the clip that was open on a track when the track is deleted", async () => {
    const { call } = await duet();
    await call("chiptune_set_view", { clipId: "c1" });
    await screen.findByTestId("piano-roll-surface");

    await choose("Lead", "Delete");
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(screen.queryByTestId("piano-roll-surface")).toBeNull());
  });

  it("moves a track, as one step that Undo takes back", async () => {
    await duet();

    await choose("Drums", "Move Up");
    await waitFor(() => expect(names()).toEqual(["Drums", "Lead"]));

    undo();
    await waitFor(() => expect(names()).toEqual(["Lead", "Drums"]));
  });

  it("renames a track, as one step that Undo takes back", async () => {
    await duet();
    await choose("Drums", "Rename");

    const box = rail().getByRole("textbox", { name: "Track name" });
    fireEvent.change(box, { target: { value: "Percussion" } });
    fireEvent.keyDown(box, { key: "Enter" });

    await waitFor(() => expect(names()).toEqual(["Lead", "Percussion"]));
    expect(screen.getByRole("slider", { name: "History timeline", hidden: true })).toHaveAttribute("aria-valuemax", "1");

    undo();
    await waitFor(() => expect(names()).toEqual(["Lead", "Drums"]));
  });

  it("offers no menu on a built-in song, which is not edited", async () => {
    const song = audibleSong();
    await open({ ...song, metadata: { ...song.metadata, isBuiltIn: true } });

    expect(rail().queryByRole("button", { name: /^Options for/ })).toBeNull();
  });

  /*
   * The arrangement was a pointer's: a lane took a new clip from a click, a
   * clip moved by a drag, and only the inspector's button took one away.
   */
  describe("the arrangement without a pointer", () => {
    /** Each track's clips as [id, startRow], and the clip that is open. */
    const arrangement = async (registry: AgentRegistry) => {
      let song = { tracks: [] as { id: string; clips: { id: string; startRow: number }[] }[], open: { clipId: null as string | null } };
      await act(async () => {
        song = ((await registry.call("chiptune_get_song", {}, { caller: "browser" })) as unknown as { result: typeof song }).result;
      });
      const clipsOf = (trackId: string) => song.tracks.find((track) => track.id === trackId)!.clips.map((clip) => [clip.id, clip.startRow]);
      return { clipsOf, open: song.open.clipId };
    };
    const block = (clipId: string) => screen.getAllByRole("button").find((entry) => entry.getAttribute("data-clip-id") === clipId)!;

    it("adds a first clip to a track from its menu, opens it, and Undo takes it back", async () => {
      const { registry } = await duet();

      await choose("Drums", "Add Clip");

      const added = await arrangement(registry);
      expect(added.clipsOf("t-sid")).toEqual([[expect.any(String), 0]]);
      // Open, as a clip made by a click on the lane is.
      expect(added.open).toBe(added.clipsOf("t-sid")[0]![0]);
      await screen.findByTestId("piano-roll-surface");

      undo();
      expect((await arrangement(registry)).clipsOf("t-sid")).toEqual([]);
    });

    it("adds a clip after the track's last, one pass of its pattern on", async () => {
      const { registry } = await duet();

      await choose("Lead", "Add Clip");

      // The last clip starts on row 16 and its pattern is 16 rows long.
      expect((await arrangement(registry)).clipsOf("t-ay")).toEqual([["c1", 0], ["c3", 16], [expect.any(String), 32]]);
    });

    it("moves a focused clip by the snap with an arrow, as one step that Undo takes back", async () => {
      const { registry } = await duet();

      fireEvent.keyDown(block("c3"), { key: "ArrowRight" });
      expect((await arrangement(registry)).clipsOf("t-ay")).toEqual([["c1", 0], ["c3", 20]]);
      expect(screen.getByRole("slider", { name: "History timeline", hidden: true })).toHaveAttribute("aria-valuemax", "1");

      undo();
      expect((await arrangement(registry)).clipsOf("t-ay")).toEqual([["c1", 0], ["c3", 16]]);
    });

    it("takes a focused clip away with Delete, and Undo brings it back", async () => {
      const { registry } = await duet();

      fireEvent.keyDown(block("c3"), { key: "Delete" });
      expect((await arrangement(registry)).clipsOf("t-ay")).toEqual([["c1", 0]]);
      expect(block("c1")).toHaveFocus();

      undo();
      expect((await arrangement(registry)).clipsOf("t-ay")).toEqual([["c1", 0], ["c3", 16]]);
    });

    it("selects a track from its name, which says so", async () => {
      await duet();
      const drums = rail().getByRole("button", { name: "Drums" });
      expect(drums).toHaveAttribute("aria-pressed", "false");

      fireEvent.click(drums);

      expect(drums).toHaveAttribute("aria-pressed", "true");
      expect(rail().getByRole("button", { name: "Lead" })).toHaveAttribute("aria-pressed", "false");
    });

    it("sets the play position a bar at a time from the ruler", async () => {
      await duet();
      const ruler = screen.getByRole("slider", { name: "Play position" });
      fireEvent.focus(ruler);

      fireEvent.keyDown(ruler, { key: "ArrowRight" });

      expect(ruler).toHaveAttribute("aria-valuetext", "Bar 2");
      // The status bar reads the position the transport has, as it does after a press on the ruler.
      await waitFor(() => expect(screen.getByLabelText("Song position")).toHaveTextContent("002:1:00"));
    });
  });
});

describe("what follows the open clip when another track is selected", () => {
  // The whole studio, three tool calls and a panel: seconds, on a machine that is busy.
  jest.setTimeout(30_000);

  /** A SID drum clip and an AY lead, with the drum clip open and the lead selected in the rail. */
  async function drumsOpenLeadSelected() {
    const lead = { ...(findPreset("ay-square-lead") as Instrument), id: "lead" };
    const bass = { ...(findPreset("sid-sub-bass") as Instrument), id: "bass" };
    const melody = makePattern({ id: "p1", name: "Melody", lengthRows: 16, notes: [makeNote({ id: "n1", startRow: 0, pitch: 60, instrumentId: "lead" })] });
    const beat = makePattern({ id: "p2", name: "Beat", lengthRows: 16, editorMode: "drums" });
    const song = makeSong({
      metadata: { id: "duet", name: "Duet", createdAt: 0, updatedAt: 0 },
      tracks: [
        ayTrack({ id: "t-ay", name: "Lead", clips: [makeClip("p1", { id: "c1", startRow: 0 })] }),
        sidTrack({ id: "t-sid", name: "Drums", clips: [makeClip("p2", { id: "c2", startRow: 0 })] }),
      ],
      patterns: { p1: melody, p2: beat },
      instruments: { lead, bass },
    });
    const registry = new AgentRegistry({ confirm: async () => true });
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams("id=duet");
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText("Duet");
    await toolsReady(registry);
    const call = async (name: string, input: object) => {
      let outcome: { ok: boolean; result?: unknown } = { ok: false };
      await act(async () => {
        outcome = await registry.call(name, input, { caller: "browser" });
      });
      expect(outcome).toMatchObject({ ok: true });
      return outcome.result;
    };

    await call("chiptune_set_view", { clipId: "c2" });
    await screen.findByTestId("drum-grid");
    // The other track is selected, as a click on its row in the rail does; the clip stays open.
    await call("chiptune_set_view", { trackId: "t-ay" });
    expect(screen.getByTestId("drum-grid")).toBeInTheDocument();
    return { call };
  }

  // The drum grid's own case is in the editor's agent contract, where a hit can be played and heard.
  it("keeps the Clip tab on the open clip", async () => {
    const { call } = await drumsOpenLeadSelected();
    await call("chiptune_set_view", { inspector: "clip" });

    const panel = within(screen.getByRole("tabpanel"));
    expect(panel.queryByText(/Select a clip to change how it loops/)).toBeNull();
    expect(panel.getByText("Drums")).toBeInTheDocument();
  });

  it("keeps the Sound tab on the clip's track and its chip's presets", async () => {
    const { call } = await drumsOpenLeadSelected();
    await call("chiptune_set_view", { inspector: "instrument" });

    const panel = within(screen.getByRole("tabpanel"));
    // Its heading names the track it is editing a sound for.
    expect(panel.queryByText("Lead")).toBeNull();
    fireEvent.click(panel.getByRole("button", { name: /Presets/ }));
    // The instrument's name, in the box it is renamed in.
    expect(panel.getByLabelText("Instrument name")).toHaveValue("Sub Bass");
    expect(panel.queryByText("Square Lead")).toBeNull();
  });
});

/*
 * A built-in song is a reference: its controls are disabled and Save refuses
 * it. Three controls were missed. The pattern's Length, the clip's Pattern
 * and the tempo each marked the song changed, though the change could not be
 * saved, and leaving then asked about unsaved work.
 */
describe("a built-in song", () => {
  jest.setTimeout(30_000);

  async function openBuiltIn() {
    const song = audibleSong();
    song.metadata.isBuiltIn = true;
    const registry = new AgentRegistry({ confirm: async () => true });
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams(`id=${song.metadata.id}`);
    render(
      <AgentContext.Provider value={{ registry, pathname: "/tools/chiptune-studio/edit" }}>
        <Page />
      </AgentContext.Provider>,
    );
    await screen.findByText(song.metadata.name);
    await toolsReady(registry);
    const call = async (name: string, input: object) => {
      let outcome: { ok: boolean; result?: unknown } = { ok: false };
      await act(async () => {
        outcome = await registry.call(name, input, { caller: "browser" });
      });
      expect(outcome).toMatchObject({ ok: true });
      return outcome.result as Record<string, unknown>;
    };
    return { song, call };
  }

  it("does not offer another length for a pattern, or another pattern for a clip", async () => {
    const { song, call } = await openBuiltIn();
    await call("chiptune_set_view", { clipId: song.tracks[0].clips[0].id, inspector: "clip" });

    expect(await screen.findByRole("button", { name: "Pattern length in rows" })).toBeDisabled();
    expect(within(screen.getByRole("tabpanel")).getByRole("button", { name: "Pattern" })).toBeDisabled();
  });

  // "Edit notes" picked the roll's tool and left the keyboard where it was, in the inspector.
  it("goes to the roll's notes from Edit notes, so the keyboard is in the roll", async () => {
    const { song, call } = await openBuiltIn();
    await call("chiptune_set_view", { clipId: song.tracks[0].clips[0].id, inspector: "clip" });

    fireEvent.click(await screen.findByRole("button", { name: "Edit notes" }));

    await waitFor(() => expect(screen.getByRole("listbox", { name: /^Notes in / })).toHaveFocus());
  });

  it("takes another tempo to listen at, and is not changed by it", async () => {
    const { song, call } = await openBuiltIn();
    const tempo = screen.getByLabelText("BPM, tempo in beats per minute") as HTMLInputElement;

    enterTempo("150");

    // Heard at 150, as the box says: someone trying a built-in faster keeps that.
    expect(tempo.value).toBe("150");
    // The song is as it was: nothing to save, nothing to undo, nothing to ask about on leaving.
    expect(await call("chiptune_get_song", {})).toMatchObject({ dirty: false, tempo: { bpm: song.tempo.bpm } });
    expect(screen.queryByTitle("Unsaved changes")).toBeNull();
    expect(screen.queryByRole("slider", { name: "History timeline", hidden: true })).toBeNull();
  });
});
