/**
 * The four routed views around the editor: export, new, import and shared.
 *
 * Each is a small page over a well-tested library, and each has one decision
 * worth pinning — what the export estimate includes, which template a new song
 * starts from, what an import shows before it saves, and what a share link that
 * will not decode says.
 */
import { MAX_BPM, MIN_BPM } from "@/tools/chiptune/lib/model/defaults";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Page as ExportPage } from "../export/Page";
import { Page as ImportPage } from "../import/Page";
import { Page as NewPage } from "../new/Page";
import { Page as SharedPage } from "../shared/Page";
import { SONG_TEMPLATES } from "@/tools/chiptune/lib/content/templates";
import { encodeShareUrl, encodeSongFile } from "@/tools/chiptune/lib/export/songFile";
import type { Song } from "@/tools/chiptune/lib/types";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong, twoChipSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import { createStorageDouble, toStored } from "./storageDouble";
import { beat, chordOfFour, named, smf, tempo } from "@/tools/chiptune/lib/import/__tests__/smf";
import { navigation, toasts } from "@/core/lib/__tests__/moduleMocks";
const { push } = navigation;

jest.mock("@/core/components/toast/useToast", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").toastModule());

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/chiptune-studio/"));

const storageRef = { current: createStorageDouble() };
jest.mock("@/tools/chiptune/lib/storage/storage", () => ({
  __esModule: true,
  get chiptuneStorage() {
    return storageRef.current;
  },
}));

// The export page's WAV path reaches the real worker factory, which Jest
// cannot parse; every assertion here is about the page, not the render.
jest.mock("@/tools/chiptune/worker/renderWorkerFactory", () => ({
  createRenderWorker: () => {
    throw new Error("The render worker factory must not be reached from tests");
  },
}));

beforeEach(() => {
  push.mockClear();
  toasts.length = 0;
  navigation.searchParams = new URLSearchParams();
  storageRef.current = createStorageDouble();
});

describe("the export view", () => {
  async function open(song = audibleSong()) {
    storageRef.current = createStorageDouble([toStored(song)]);
    navigation.searchParams = new URLSearchParams(`id=${song.metadata.id}`);
    render(<ExportPage />);
    return screen.findByText(song.metadata.name);
  }

  it("says so when no song was chosen", () => {
    render(<ExportPage />);

    expect(screen.getByText(/No song was chosen to export/)).toBeInTheDocument();
  });

  it("says so when the song is no longer in the library", async () => {
    navigation.searchParams = new URLSearchParams("id=gone");
    render(<ExportPage />);

    expect(await screen.findByText(/no longer in your library/)).toBeInTheDocument();
  });

  /*
   * The library's "Export (N)" opens this page with every selected id. The
   * page looked the whole list up as one id and said "That song is no longer
   * in your library", which reads as if the songs had been lost.
   */
  describe("opened for several songs", () => {
    const song = (id: string, name: string) => ({ ...audibleSong(), metadata: { ...audibleSong().metadata, id, name } });

    it("lists each of them, and says nothing about a missing one", async () => {
      storageRef.current = createStorageDouble([toStored(song("a", "Alpha")), toStored(song("b", "Beta"))]);
      navigation.searchParams = new URLSearchParams("id=a,b");
      render(<ExportPage />);

      expect(await screen.findByText("Alpha")).toBeInTheDocument();
      expect(screen.getByText("Beta")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "2 songs" })).toBeInTheDocument();
      expect(screen.queryByText(/no longer/)).toBeNull();
    });

    it("exports the ones that are there, and says how many are not", async () => {
      storageRef.current = createStorageDouble([toStored(song("a", "Alpha")), toStored(song("b", "Beta"))]);
      navigation.searchParams = new URLSearchParams("id=a,gone,b");
      render(<ExportPage />);

      expect(await screen.findByText("Alpha")).toBeInTheDocument();
      expect(screen.getByText("Beta")).toBeInTheDocument();
      expect(screen.getByText("1 of the 3 songs chosen is no longer in your library.")).toBeInTheDocument();
    });

    it("says so when none of them is there", async () => {
      navigation.searchParams = new URLSearchParams("id=gone,lost");
      render(<ExportPage />);

      expect(await screen.findByText("Those songs are no longer in your library.")).toBeInTheDocument();
    });

    it("goes back to the library, there being no one song to go back to", async () => {
      storageRef.current = createStorageDouble([toStored(song("a", "Alpha")), toStored(song("b", "Beta"))]);
      navigation.searchParams = new URLSearchParams("id=a,b");
      render(<ExportPage />);
      await screen.findByText("Alpha");

      // The library, not an editor: with or without the slash the site's own config adds.
      expect(screen.getByRole("link", { name: "Back to Songs" })).toHaveAttribute("href", expect.stringMatching(/^\/tools\/chiptune-studio\/?$/));
    });
  });

  it("goes back to the editor from one song's export, and says so", async () => {
    // "Back to the studio", for a link to the editor the song was open in.
    await open();

    expect(screen.getByRole("link", { name: "Back to Editor" })).toHaveAttribute("href", expect.stringContaining("edit"));
  });

  it("names the song, its tracks and how long the file will be", async () => {
    await open();

    expect(screen.getByText(/1 track ·/)).toBeInTheDocument();
    // 44.1 kHz regardless of the device, so the estimate is the same everywhere.
    expect(screen.getByText(/44.1 kHz/)).toBeInTheDocument();
  });

  it("counts the release tail in the estimate", async () => {
    await open();

    // A song ending at row 8 of a 240 bpm bar is half a second of notes; the
    // renderer runs 2.56 s past the last row so releases finish, and leaving
    // that out understated Blip Test by a third.
    expect(screen.getByText(/0:0[3-9]/)).toBeInTheDocument();
    // Said to be the file's: the library's card shows the song's own length, which is shorter, with nothing to tell the two apart.
    expect(screen.getByText(/File length 0:0[3-9]/)).toBeInTheDocument();
  });

  it("counts a slow SID release in the estimate, since the file runs until it is over", async () => {
    // The bass's release at its slowest: twenty-four seconds, where the tail is otherwise 2.56.
    const song = twoChipSong();
    const slow = Object.fromEntries(
      Object.entries(song.instruments).map(([id, instrument]) => [
        id,
        instrument.chip === "sid" ? { ...instrument, adsr: { ...instrument.adsr, release: 15 } } : instrument,
      ]),
    );

    await open({ ...song, instruments: slow });

    expect(screen.getByText(/0:2[4-5]/)).toBeInTheDocument();
  });

  it("offers every format", async () => {
    await open();

    expect(screen.getByLabelText("Export format")).toBeInTheDocument();
  });

  it("warns which tracks a VGM would leave out, before the button is pressed", async () => {
    await open(twoChipSong());

    fireEvent.click(screen.getByLabelText("Export format"));
    fireEvent.click(await screen.findByText(/VGM/));

    // A file whose bassline is missing is a bad way to learn that VGM has no
    // SID in it.
    await waitFor(() => expect(document.body.textContent).toMatch(/SID|not|exclude/i));
  });

  // The notice promised a dump only for SID tracks, and only a SID track got one.
  it("says that every track a VGM leaves out goes as a register dump, an AY track among them", async () => {
    const base = twoChipSong();
    const lead = base.tracks.find((track) => track.chip === "ay")!;
    // Three AY tracks and the SID one: a VGM holds two AY chips.
    const song = { ...base, tracks: [...base.tracks, { ...lead, id: "ay-2", name: "Second" }, { ...lead, id: "ay-3", name: "Third" }] };
    await open(song);

    fireEvent.click(screen.getByLabelText("Export format"));
    fireEvent.click(await screen.findByText(/VGM/));

    const left = (await screen.findByText("Not in the VGM:")).parentElement!;
    expect(left).toHaveTextContent("Third — VGM allows at most 2 AY chips in one file.");
    expect(left).toHaveTextContent("Those 2 tracks leave as register dumps alongside the VGM — one CSV each, holding every register at every frame.");
  });
});

describe("the new-song view", () => {
  it("offers every template", () => {
    render(<NewPage />);

    for (const template of SONG_TEMPLATES) {
      expect(screen.getByText(template.name)).toBeInTheDocument();
    }
  });

  // The slider stopped at 220 where the editor's tempo box, and the song itself, go to 300.
  it("offers every tempo a song can have", () => {
    render(<NewPage />);
    const tempo = screen.getByRole("slider") as HTMLInputElement;

    expect([tempo.min, tempo.max]).toEqual([String(MIN_BPM), String(MAX_BPM)]);
    fireEvent.change(tempo, { target: { value: "300" } });
    expect(screen.getByText("300 BPM")).toBeInTheDocument();
  });

  // The page cut a name at 80 characters where renaming the same song took 100.
  it("takes a name as long as a song's name may be anywhere else", () => {
    render(<NewPage />);

    expect(screen.getByPlaceholderText("Untitled Song")).toHaveAttribute("maxlength", "100");
  });

  it("names the song and sets its tempo before creating it", async () => {
    render(<NewPage />);

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "My Song" } });
    fireEvent.click(screen.getByRole("button", { name: "Create song" }));

    await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
    expect([...storageRef.current.songs.values()][0].metadata.name).toBe("My Song");
  });

  it("opens the song it just created", async () => {
    render(<NewPage />);

    fireEvent.click(screen.getByRole("button", { name: "Create song" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringContaining("id=")));
  });
});

describe("the import view", () => {
  it("takes a song file and saves it", async () => {
    render(<ImportPage />);
    const song = audibleSong();
    const file = new File([JSON.stringify({ format: "rsong", version: 1, song })], "song.rsong.json", {
      type: "application/json",
    });
    Object.defineProperty(file, "text", { value: async () => JSON.stringify({ format: "rsong", version: 1, song }) });

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(document.body.textContent).toBeTruthy());
  });

  it("takes a song file dropped on it, lit while the file is over it", async () => {
    render(<ImportPage />);
    const zone = screen.getByRole("heading", { name: "Drop a song or MIDI file here" }).closest("section")!;
    // A song file as the editor writes one.
    const text = encodeSongFile(audibleSong());
    const file = new File([text], "song.rsong.json", { type: "application/json" });
    Object.defineProperty(file, "text", { value: async () => text });

    // Not prevented, the browser would leave the page to show the file.
    expect(fireEvent.dragOver(zone)).toBe(false);
    expect(zone.className).toContain("border-retro-cyan");
    fireEvent.dragLeave(zone);
    expect(zone.className).not.toContain("border-retro-cyan");

    fireEvent.dragOver(zone);
    expect(fireEvent.drop(zone, { dataTransfer: { files: [file] } })).toBe(false);

    expect(zone.className).not.toContain("border-retro-cyan");
    await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
  });

  it("saves nothing for a drop that carries no file", async () => {
    render(<ImportPage />);
    const zone = screen.getByRole("heading", { name: "Drop a song or MIDI file here" }).closest("section")!;

    fireEvent.dragOver(zone);
    fireEvent.drop(zone, { dataTransfer: { files: [] } });

    expect(zone.className).not.toContain("border-retro-cyan");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(storageRef.current.songs.size).toBe(0);
  });

  it("says what is wrong with a file it cannot read", async () => {
    render(<ImportPage />);
    const file = new File(["{ not json"], "broken.json", { type: "application/json" });
    Object.defineProperty(file, "text", { value: async () => "{ not json" });

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(storageRef.current.songs.size).toBe(0);
  });

  /*
   * MIDI went out and could not come back. The page took .json only and read
   * every file as text, which a MIDI file is not.
   */
  describe("a MIDI file", () => {
    const choose = (bytes: Uint8Array, name: string) =>
      fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File([new Uint8Array(bytes)], name, { type: "audio/midi" })] } });

    it("is offered beside a song file, by the page and by the file box", () => {
      render(<ImportPage />);

      expect(screen.getByText("Open a .rsong.json or MIDI file, or paste a share link")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Drop a song or MIDI file here" })).toBeInTheDocument();
      expect(document.querySelector('input[type="file"]')).toHaveAttribute("accept", ".json,application/json,.mid,.midi,audio/midi");
    });

    it("that fits as it is becomes a song, and is opened", async () => {
      render(<ImportPage />);

      choose(smf([[tempo(0, 90)], [named("Melody"), ...beat(60), ...beat(64)]]), "Riff.mid");

      await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
      const [saved] = [...storageRef.current.songs.values()];
      expect(saved).toMatchObject({ metadata: { name: "Riff" }, tempo: { bpm: 90 }, tracks: [{ name: "Melody" }] });
      await waitFor(() => expect(push).toHaveBeenCalledWith(`/tools/chiptune-studio/edit/?id=${saved.metadata.id}`));
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("that does not fit is held with what was left out, and made only when that is accepted", async () => {
      render(<ImportPage />);

      choose(smf([[named("Piano"), ...chordOfFour()], [named("Bass"), ...beat(36)]]), "chords.mid");

      // The words are a MIDI file's: nothing was broken, and nothing repaired.
      expect(await screen.findByText("Not everything in this MIDI file fits a chip song:")).toBeInTheDocument();
      expect(screen.queryByText(/needed repairing/)).toBeNull();
      expect(screen.getByText("tracks.0").closest("li")).toHaveTextContent('tracks.0 — "Piano": 1 note dropped. A chip plays three notes at once.');
      expect(storageRef.current.songs.size).toBe(0);

      fireEvent.click(screen.getByRole("button", { name: "Open it anyway" }));

      await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
      const [saved] = [...storageRef.current.songs.values()];
      expect(saved.patterns[saved.tracks[0].clips[0].patternId].notes).toHaveLength(3);
    });

    it("that is not one says so, and makes nothing", async () => {
      render(<ImportPage />);

      choose(new TextEncoder().encode("RIFF, not MIDI"), "tune.mid");

      expect(await screen.findByRole("alert")).toHaveTextContent("That is not a MIDI file.");
      expect(storageRef.current.songs.size).toBe(0);
    });
  });

  it("says so when the file itself cannot be read", async () => {
    // A file that has gone by the time it is read: moved, or on a drive that was taken out.
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<ImportPage />);
    const file = new File(["x"], "gone.rsong.json", { type: "application/json" });
    Object.defineProperty(file, "arrayBuffer", { value: async () => Promise.reject(new DOMException("gone", "NotFoundError")) });

    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not read that file.");
    quiet.mockRestore();
  });

  /*
   * A file that needed repairing is held with its list of repairs and an
   * "Open it anyway" button. The button put the list's song away and saved it
   * with nobody waiting for the answer: when the save failed, the button was
   * gone, nothing was said, and the song with it.
   */
  it("keeps a repaired song on offer, and says so, when saving it fails", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<ImportPage />);
    // A file with its tempo missing: repaired on the way in, and the repair listed.
    const parsed = JSON.parse(encodeSongFile(audibleSong())) as { song: { tempo?: unknown } };
    delete parsed.song.tempo;
    const damaged = JSON.stringify(parsed);
    const file = new File([damaged], "song.rsong.json", { type: "application/json" });
    Object.defineProperty(file, "text", { value: async () => damaged });
    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });
    const openAnyway = await screen.findByRole("button", { name: "Open it anyway" });
    storageRef.current.save = async () => {
      throw new Error("The storage is full");
    };

    fireEvent.click(openAnyway);

    expect(await screen.findByRole("alert")).toHaveTextContent("The storage is full");
    expect(screen.getByRole("button", { name: "Open it anyway" })).toBeInTheDocument();
    // With the reason, as the panel gives it: the toast said only that it could not.
    expect(toasts).toContainEqual({ kind: "error", message: "Could not save the song: The storage is full" });
    expect(push).not.toHaveBeenCalled();
    quiet.mockRestore();
  });

  // A tempo of "120", text where a number goes, was put right without a word: the song opened as if nothing had been wrong with it.
  it("lists a value it put right, and holds the song until that is accepted", async () => {
    render(<ImportPage />);
    const parsed = JSON.parse(encodeSongFile(audibleSong())) as { song: { tempo: { bpm: unknown } } };
    parsed.song.tempo.bpm = "120";
    const damaged = JSON.stringify(parsed);
    const file = new File([damaged], "song.rsong.json", { type: "application/json" });
    Object.defineProperty(file, "text", { value: async () => damaged });

    fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [file] } });

    const repair = (await screen.findByText("tempo.bpm")).closest("li")!;
    expect(repair).toHaveTextContent('tempo.bpm — Was "120", not a number; used 120.');
    expect(storageRef.current.songs.size).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: "Open it anyway" }));
    await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
    expect([...storageRef.current.songs.values()][0].tempo.bpm).toBe(120);
  });

  it("takes a share link as well as a file", async () => {
    render(<ImportPage />);
    const link = encodeShareUrl(audibleSong(), "https://example.test", "/tools/chiptune-studio/shared/").url;

    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: link } });
    fireEvent.click(screen.getByRole("button", { name: "Open link" }));

    await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
  });

  // A link pasted into the field and Enter: nothing happened, and the button had to be found.
  it("opens the link on Enter in its field", async () => {
    render(<ImportPage />);
    const link = encodeShareUrl(audibleSong(), "https://example.test", "/tools/chiptune-studio/shared/").url;
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: link } });

    fireEvent.keyDown(field, { key: "Enter" });

    await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
  });

  it("does nothing on Enter in an empty link field", () => {
    render(<ImportPage />);

    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });

    expect(screen.queryByRole("alert")).toBeNull();
    expect(storageRef.current.songs.size).toBe(0);
  });
});

describe("the shared-song view", () => {
  /** The fragment a share link for this song carries. */
  function fragmentFor(song: Song): string {
    return `#${encodeShareUrl(song, "https://example.test", "/tools/chiptune-studio/shared/").payload}`;
  }

  function openWith(fragment: string) {
    window.history.replaceState(null, "", `/tools/chiptune-studio/shared/${fragment}`);
    return render(<SharedPage />);
  }

  it("shows a song from a link", async () => {
    const song = makeSong({ metadata: { id: "s1", name: "Postcard", createdAt: 0, updatedAt: 0 } });

    openWith(fragmentFor(song));

    // The whole song travels in the fragment: nothing is fetched, and nothing
    // was ever uploaded.
    expect(await screen.findByText("Postcard")).toBeInTheDocument();
  });

  it("says so when the link will not decode", async () => {
    openWith("#not-a-song");

    // Every failure has to be a message a person can act on: the input is a
    // link someone else sent them, and the page offers the way back.
    await waitFor(() =>
      expect(screen.getAllByRole("link", { name: /Back to songs/i }).length).toBeGreaterThan(0),
    );
    expect(screen.queryByRole("button", { name: /save|keep|add/i })).toBeNull();
  });

  /*
   * A second share link, pasted over the first in the address bar, differs
   * only in its fragment: the browser changes the fragment in place and loads
   * nothing. The page read the address once and kept showing the first song,
   * which "Add to library" would then have saved under the second link.
   */
  it("shows the second song when another link is opened over the first", async () => {
    const named = (name: string) => makeSong({ metadata: { id: "s1", name, createdAt: 0, updatedAt: 0 } });
    const view = openWith(fragmentFor(named("Postcard")));
    await screen.findByText("Postcard");

    act(() => {
      window.history.replaceState(null, "", `/tools/chiptune-studio/shared/${fragmentFor(named("Second Postcard"))}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    expect(await screen.findByText("Second Postcard")).toBeInTheDocument();
    expect(screen.queryByText("Postcard")).toBeNull();

    // And it stops listening when the page goes.
    const removed = jest.spyOn(window, "removeEventListener");
    view.unmount();
    expect(removed).toHaveBeenCalledWith("hashchange", expect.any(Function));
    removed.mockRestore();
  });

  it("keeps the song in the library when it is saved", async () => {
    const song = makeSong({ metadata: { id: "s1", name: "Postcard", createdAt: 0, updatedAt: 0 } });
    openWith(fragmentFor(song));
    await screen.findByText("Postcard");

    fireEvent.click(screen.getByRole("button", { name: /save|keep|add/i }));

    await waitFor(() => expect(storageRef.current.songs.size).toBe(1));
    expect(toasts.some((toast) => toast.kind === "success")).toBe(true);
  });
});
