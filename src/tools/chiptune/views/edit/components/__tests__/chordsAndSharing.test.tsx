/**
 * The chord lane, the share modal and the audio debug overlay — the last three
 * view files that no test reached.
 *
 * The chord lane is where the harmony the piano roll colours notes against is
 * entered, and its picker leads with the chords that fit the song's key: "the
 * I, the IV and the V" is the one piece of theory worth handing someone.
 */
import { URL_LENGTH_MESSAGES } from "@/core/lib/storage/sharingUtils";
import { fireEvent, render, screen } from "@testing-library/react";
import { AudioDebugHud } from "@/tools/chiptune/views/edit/components/AudioDebugHud";
import { ChordLane, ChordRailHeader } from "../ChordLane";
import { ShareModal } from "@/tools/chiptune/views/edit/modals/ShareModal";
import { DEFAULT_LANE_HEIGHT, type ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { createNote, createPattern, createSong } from "@/tools/chiptune/lib/model/defaults";
import { makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { ChordEvent } from "@/tools/chiptune/lib/types";

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const SCALE: ArrangementScale = { pixelsPerRow: 4, laneHeight: DEFAULT_LANE_HEIGHT, rowsPerBar: 16 };

const CHORD: ChordEvent = { id: "c1", startRow: 0, lengthRows: 16, root: 0, quality: "major" };

describe("ChordLane", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof ChordLane>> = {}) {
    const handlers = {
      onAddingChange: jest.fn(),
      onAddChord: jest.fn(),
      onChangeChord: jest.fn(),
      onRemoveChord: jest.fn(),
      onAuditionChord: jest.fn(),
    };
    render(
      <ChordLane
        song={makeSong({ chords: [CHORD] })}
        scale={SCALE}
        width={400}
        readOnly={false}
        isAdding={false}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("says what the lane is for while it is empty", () => {
    mount({ song: makeSong({ chords: [] }) });

    expect(screen.getByText(/the piano roll will show you which notes fit/i)).toBeInTheDocument();
  });

  it("draws a block per chord, named", () => {
    mount();

    expect(screen.getByRole("button", { name: /^C/ })).toBeInTheDocument();
  });

  it("sounds a chord when the pointer reaches it", () => {
    const { onAuditionChord } = mount();

    fireEvent.mouseEnter(screen.getByRole("button", { name: /^C/ }));

    // The name is not the only thing describing a chord.
    expect(onAuditionChord).toHaveBeenCalledWith(expect.arrayContaining([expect.any(Number)]));
  });

  it("opens the picker on a chord and changes it", () => {
    const { onChangeChord } = mount();

    fireEvent.click(screen.getByRole("button", { expanded: false, name: /^C/ }));
    // A song with no key offers every root and every quality.
    fireEvent.click(screen.getByRole("button", { name: "G" }));
    fireEvent.click(screen.getByRole("button", { name: "Gm" }));

    expect(onChangeChord).toHaveBeenCalledWith("c1", 7, "minor");
  });

  it("adds a chord when the picker is open for a new one", () => {
    const { onAddChord } = mount({ song: makeSong({ chords: [] }), isAdding: true });

    // Pick the root first; the quality grid then relabels itself around it, so
    // the major triad is only called "F" once F is the root.
    fireEvent.click(screen.getByRole("button", { name: "F" }));
    fireEvent.click(screen.getAllByRole("button", { name: "F" })[1]);

    expect(onAddChord).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), 5, "major");
  });

  it("closes the picker without choosing anything", () => {
    const { onChangeChord, onAddChord } = mount();

    fireEvent.click(screen.getByRole("button", { expanded: false, name: /^C/ }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onChangeChord).not.toHaveBeenCalled();
    expect(onAddChord).not.toHaveBeenCalled();
  });

  it("removes a chord", () => {
    const { onRemoveChord } = mount();

    fireEvent.click(screen.getByTitle(/^Remove /));

    expect(onRemoveChord).toHaveBeenCalledWith("c1");
  });

  it("offers no removal and no editing on a read-only song", () => {
    mount({ readOnly: true });

    expect(screen.queryByTitle(/^Remove /)).toBeNull();
    expect(screen.getByRole("button", { name: /^C/ })).toBeDisabled();
  });
});

describe("ChordRailHeader", () => {
  it("labels the lane and offers to add a chord", () => {
    const onAddingChange = jest.fn();
    render(<ChordRailHeader readOnly={false} isAdding={false} onAddingChange={onAddingChange} />);

    expect(screen.getByText("Chords")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button"));

    expect(onAddingChange).toHaveBeenCalledWith(true);
  });

  it("adds nothing on a read-only song", () => {
    const onAddingChange = jest.fn();
    render(<ChordRailHeader readOnly isAdding={false} onAddingChange={onAddingChange} />);

    fireEvent.click(screen.getByRole("button"));

    expect(onAddingChange).not.toHaveBeenCalled();
  });
});

describe("ShareModal", () => {
  it("puts the whole song in the link", () => {
    render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);

    const link = screen.getByLabelText("Share link") as HTMLTextAreaElement;
    expect(link.value).toContain("#");
    // Nothing is uploaded and the link keeps working offline, which is only
    // true because the payload is the song.
    expect(link.value.length).toBeGreaterThan(100);
  });

  it("reports the link's length, so a song that will not fit says so", () => {
    render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);

    // Browsers and chat apps differ on the limit, so the number is shown
    // rather than a bare pass or fail.
    expect(document.body.textContent).toMatch(/\d[\d,]* characters/);
  });

  // The song that will not fit was told to save a file instead, with nothing in the dialog to do it.
  it("offers to save a file from the dialog when the song is too large for a link", () => {
    const notes = Array.from({ length: 3000 }, (_, index) => createNote({ startRow: index % 64, pitch: 36 + (index % 48), instrumentId: "i" }));
    const pattern = createPattern({ lengthRows: 64, notes });
    const huge = { ...createSong("Huge"), patterns: { [pattern.id]: pattern } };
    const onSaveFile = jest.fn();
    render(<ShareModal song={huge} isOpen onClose={jest.fn()} onSaveFile={onSaveFile} />);

    // Said once, in the words every share dialog has for it: it was said beside the count and again in the box.
    expect(screen.getAllByText(URL_LENGTH_MESSAGES.error)).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/character limit|too large to fit in a link/);

    fireEvent.click(screen.getByRole("button", { name: "Save as File" }));

    expect(onSaveFile).toHaveBeenCalledTimes(1);
  });

  it("offers no file for a song that fits", () => {
    render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} onSaveFile={jest.fn()} />);

    expect(screen.queryByRole("button", { name: "Save as File" })).toBeNull();
  });

  it("builds nothing while it is closed", () => {
    render(<ShareModal song={audibleSong()} isOpen={false} onClose={jest.fn()} />);

    expect(screen.queryByLabelText("Share link")).toBeNull();
  });

  describe("copying the link", () => {
    function browser(clipboard: unknown, execCommand: (() => boolean) | undefined) {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard });
      Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
    }
    afterEach(() => browser(undefined, undefined));

    it("says copied once the link is on the clipboard", async () => {
      const written: string[] = [];
      browser({ writeText: async (text: string) => void written.push(text) }, undefined);
      render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
      expect(written[0]).toBe((screen.getByLabelText("Share link") as HTMLTextAreaElement).value);
    });

    it("says the copy failed when the browser refuses", async () => {
      // The refusal had no handler: the button stayed "Copy link" and nothing was said.
      browser({ writeText: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) }, () => false);
      render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      expect(await screen.findByRole("button", { name: "Copy Failed" })).toBeInTheDocument();
    });

    it("says the copy failed where there is no clipboard, instead of doing nothing", async () => {
      browser(undefined, undefined);
      render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      expect(await screen.findByRole("button", { name: "Copy Failed" })).toBeInTheDocument();
    });

    /*
     * A copy the browser refuses turned the button to "Copy Failed" with the
     * reason in a tooltip, and left the user to select the link themselves.
     */
    it("selects the link and says why, in the dialog, when the copy is refused", async () => {
      browser({ writeText: async () => Promise.reject(new DOMException("denied", "NotAllowedError")) }, () => false);
      render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);
      const link = screen.getByLabelText("Share link") as HTMLTextAreaElement;

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("The link is selected");
      // The reason the button's tooltip carried, where it can be read.
      expect(alert.textContent!.length).toBeGreaterThan("The link is selected: copy it with Ctrl+C.".length);
      expect(link).toHaveFocus();
      expect([link.selectionStart, link.selectionEnd]).toEqual([0, link.value.length]);
    });

    it("says nothing of a failure for a copy that was made", async () => {
      browser({ writeText: async () => undefined }, undefined);
      render(<ShareModal song={audibleSong()} isOpen onClose={jest.fn()} />);

      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

      expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });
});

describe("AudioDebugHud", () => {
  const stats = { queueDepth: 3, pending: 1, underruns: 0, lastRenderMs: 4.2, realtimeRatio: 12.5 };

  afterEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("stays out of the way unless it is asked for", () => {
    render(<AudioDebugHud stats={stats as never} quality="accurate" />);

    expect(screen.queryByLabelText("Audio debug")).toBeNull();
  });

  it("reports the queue when ?debug=audio is on", () => {
    window.history.replaceState(null, "", "/tools/chiptune-studio/edit/?debug=audio");

    render(<AudioDebugHud stats={stats as never} quality="accurate" />);

    // The architecture note commits to measuring the buffer queue rather than
    // assuming it works; this is where those numbers come from.
    const hud = screen.getByLabelText("Audio debug");
    expect(hud.textContent).toContain("accurate");
    expect(hud.textContent).toContain("3");
  });

  it("marks underruns, which are the number that matters", () => {
    window.history.replaceState(null, "", "/tools/chiptune-studio/edit/?debug=audio");

    render(<AudioDebugHud stats={{ ...stats, underruns: 2 } as never} quality="fast" />);

    expect(screen.getByLabelText("Audio debug").textContent).toContain("2");
  });
});
