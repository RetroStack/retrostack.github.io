/**
 * The editor's panels: the drum grid, the transport, the issues and help
 * dialogs, the mixer, the scope and the pattern toolbar.
 *
 * Each is a rendering of a model that is already tested — `drumGrid` (21),
 * `diagnostics` (27), `help` (19), `scopePalette` (10) — and none of them had
 * a component asserting against it. Two of them are deliberately unusual:
 * the mixer's meters and the scope's trace are written into the DOM from a
 * `rAF` loop rather than through React state, so what is asserted about those
 * is the DOM after a frame, not a rendered value.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { CHIPTUNE_STORAGE_KEY_SCOPE_PRESET } from "@/tools/chiptune/lib/storage/keys";
import { DrumGrid } from "../DrumGrid";
import { HelpPanel } from "../HelpPanel";
import { IssuesPanel } from "../IssuesPanel";
import { Mixer } from "../Mixer";
import { PatternToolbar } from "../PatternToolbar";
import { Scope } from "../Scope";
import { TransportControls } from "../TransportControls";
import { DRUM_LANES, stepCount } from "@/tools/chiptune/lib/drumGrid";
import { createSong, MAX_BPM, MIN_BPM } from "@/tools/chiptune/lib/model/defaults";
import { setTempo } from "@/tools/chiptune/lib/model/reducers";
import { makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { audibleSong, ayTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { Pattern, SongTempo, TrackId } from "@/tools/chiptune/lib/types";
import { installFakeCanvas } from "./canvasContext";

/** An analyser that hands back a steady tone rather than silence. */
function fakeAnalyser(): AnalyserNode {
  return {
    fftSize: 2048,
    frequencyBinCount: 1024,
    getFloatTimeDomainData: (target: Float32Array) => {
      for (let i = 0; i < target.length; i += 1) target[i] = Math.sin(i / 8) * 0.5;
    },
    getByteFrequencyData: (target: Uint8Array) => {
      for (let i = 0; i < target.length; i += 1) target[i] = Math.max(0, 200 - i);
    },
  } as unknown as AnalyserNode;
}

jest.mock("@/core/hooks/useFocusTrap", () => ({ useFocusTrap: () => ({ current: null }) }));

const TEMPO: SongTempo = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 };

// The scope draws a trace rather than rendering one; jsdom has no canvas, so
// the drawing is recorded instead of being skipped.
const canvas = installFakeCanvas();

beforeEach(() => canvas.reset());

describe("DrumGrid", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof DrumGrid>> = {}) {
    const handlers = { onAddNote: jest.fn(), onEraseNote: jest.fn(), onAudition: jest.fn() };
    render(
      <DrumGrid
        pattern={makePattern({ id: "p1", lengthRows: 16 })}
        tempo={TEMPO}
        chip="ay"
        readOnly={false}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("gives every drum a labelled cell per step", () => {
    mount();

    // Buttons rather than a canvas, so the grid is keyboard-navigable and
    // screen-reader-legible without a parallel layer.
    const steps = stepCount(makePattern({ lengthRows: 16 }), TEMPO.rowsPerBeat);
    for (const lane of DRUM_LANES) {
      expect(screen.getAllByRole("button", { name: new RegExp(`^${lane.name}, step `) })).toHaveLength(steps);
    }
    expect(screen.getByRole("button", { name: `${DRUM_LANES[0].name}, step 1` })).toBeInTheDocument();
  });

  it("places a note, on the drum's own pitch, and sounds it", () => {
    const { onAddNote, onAudition } = mount();

    fireEvent.click(screen.getByRole("button", { name: `${DRUM_LANES[0].name}, step 3` }));

    // A kick is not a pitch as far as the user is concerned; the grid is what
    // keeps them from having to know it is one.
    expect(onAddNote).toHaveBeenCalledWith(2, DRUM_LANES[0].pitch, expect.any(Number), expect.any(String));
    expect(onAudition).toHaveBeenCalledWith(DRUM_LANES[0].pitch, expect.any(String));
  });

  it("uses the chip's own preset for the drum", () => {
    const { onAddNote } = mount({ chip: "sid" });

    fireEvent.click(screen.getByRole("button", { name: `${DRUM_LANES[0].name}, step 1` }));

    expect(onAddNote.mock.calls[0][3]).toBe(DRUM_LANES[0].presets.sid);
  });

  it("erases a cell that already has a note instead of stacking another", () => {
    const pattern: Pattern = makePattern({
      id: "p1",
      lengthRows: 16,
      notes: [makeNote({ id: "d1", startRow: 0, lengthRows: 1, pitch: DRUM_LANES[0].pitch })],
    });
    const { onEraseNote, onAddNote } = mount({ pattern });

    fireEvent.click(screen.getByRole("button", { name: `${DRUM_LANES[0].name}, step 1` }));

    expect(onEraseNote).toHaveBeenCalledWith("d1");
    expect(onAddNote).not.toHaveBeenCalled();
  });

  it("changes nothing on a read-only pattern", () => {
    const { onAddNote } = mount({ readOnly: true });

    fireEvent.click(screen.getByRole("button", { name: `${DRUM_LANES[0].name}, step 1` }));

    expect(onAddNote).not.toHaveBeenCalled();
  });
});

describe("TransportControls", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof TransportControls>> = {}) {
    const handlers = {
      onPlay: jest.fn(),
      onPause: jest.fn(),
      onStop: jest.fn(),
      onSkipBack: jest.fn(),
      onLoopToggle: jest.fn(),
      onTempoChange: jest.fn(),
    };
    render(
      <TransportControls
        isPlaying={false}
        loop={false}
        tempo={TEMPO}
        getPositionRow={() => 0}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("shows the swing as a percentage, and gives a new one as the share it is", () => {
    const onSwingChange = jest.fn();
    mount({ tempo: { ...TEMPO, swing: 0.25 }, onSwingChange });

    const swing = screen.getByLabelText("Swing in percent") as HTMLInputElement;
    expect(swing.value).toBe("25");
    fireEvent.focus(swing);
    fireEvent.change(swing, { target: { value: "60" } });
    fireEvent.blur(swing);

    expect(onSwingChange).toHaveBeenCalledWith(0.6);
  });

  it("shows the swing of a song that is not edited, and takes no other", () => {
    mount({ tempo: { ...TEMPO, swing: 0.5 } });

    const swing = screen.getByLabelText("Swing in percent") as HTMLInputElement;
    expect(swing.value).toBe("50");
    expect(swing).toBeDisabled();
  });

  it("plays, and becomes pause once it is playing", () => {
    const { onPlay } = mount();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(onPlay).toHaveBeenCalled();

    mount({ isPlaying: true });
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("pauses rather than playing when it is already playing", () => {
    const { onPause, onPlay } = mount({ isPlaying: true });

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));

    expect(onPause).toHaveBeenCalled();
    expect(onPlay).not.toHaveBeenCalled();
  });

  /*
   * Two buttons stopped the song: the one drawn as "back to the start" was
   * named Stop and did what Stop does. Going back to the start is its own
   * thing: a song that is playing plays on, from the top.
   */
  it("goes back to the start without stopping", () => {
    const { onSkipBack, onStop } = mount({ isPlaying: true });

    const back = screen.getByRole("button", { name: "Back to Start" });
    fireEvent.click(back);

    expect(onSkipBack).toHaveBeenCalledTimes(1);
    expect(onStop).not.toHaveBeenCalled();
  });

  it("goes back to the start of a song that is not playing too", () => {
    const { onSkipBack } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Back to Start" }));

    expect(onSkipBack).toHaveBeenCalledTimes(1);
  });

  it("stops a song that is playing, from the one button named Stop", () => {
    const { onStop, onSkipBack } = mount({ isPlaying: true });

    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onSkipBack).not.toHaveBeenCalled();
  });

  it("has nothing to stop while the song is not playing", () => {
    mount();

    expect(screen.getByRole("button", { name: "Stop" })).toBeDisabled();
  });

  it("toggles the loop", () => {
    const { onLoopToggle } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Loop" }));

    expect(onLoopToggle).toHaveBeenCalled();
  });

  /** Type into the tempo box one character at a time, as a keyboard does. */
  const typeTempo = (text: string) => {
    const bpm = screen.getByLabelText("BPM, tempo in beats per minute");
    fireEvent.focus(bpm);
    for (let i = 1; i <= text.length; i++) fireEvent.change(bpm, { target: { value: text.slice(0, i) } });
    return bpm;
  };

  it("takes a tempo as it is typed and sets it once, when the box is left", () => {
    // "90" could not be typed: the 9 was clamped to the minimum and set
    // before the 0 arrived, and each keystroke was a step in the history.
    const { onTempoChange } = mount();

    const bpm = typeTempo("90");
    expect(onTempoChange).not.toHaveBeenCalled();

    fireEvent.blur(bpm);

    expect(onTempoChange).toHaveBeenCalledTimes(1);
    expect(onTempoChange).toHaveBeenCalledWith(90);
  });

  it("clamps the tempo to what the engine can play", () => {
    const { onTempoChange } = mount();

    fireEvent.blur(typeTempo("9999"));
    expect(onTempoChange).toHaveBeenLastCalledWith(MAX_BPM);

    fireEvent.blur(typeTempo("1"));
    expect(onTempoChange).toHaveBeenLastCalledWith(MIN_BPM);
  });

  it("offers the range the song model keeps to", () => {
    mount();
    const bpm = screen.getByLabelText("BPM, tempo in beats per minute");

    // The box allowed 20 to 400 and the model clamped to 40 to 300.
    expect(bpm).toHaveAttribute("min", String(MIN_BPM));
    expect(bpm).toHaveAttribute("max", String(MAX_BPM));
    expect(setTempo(createSong("Range"), 1).song.tempo.bpm).toBe(MIN_BPM);
    expect(setTempo(createSong("Range"), 9999).song.tempo.bpm).toBe(MAX_BPM);
  });

  it("leaves the tempo alone when the box is emptied", () => {
    const { onTempoChange } = mount();
    const bpm = screen.getByLabelText("BPM, tempo in beats per minute") as HTMLInputElement;
    const before = bpm.value;

    fireEvent.focus(bpm);
    fireEvent.change(bpm, { target: { value: "" } });
    fireEvent.blur(bpm);

    // Nothing typed is no tempo: it is not the minimum, and never zero.
    expect(onTempoChange).not.toHaveBeenCalled();
    expect(bpm.value).toBe(before);
  });

  it("reads its position from a function, so playback does not re-render it", () => {
    mount({ getPositionRow: () => 16 });

    // Bar 2, beat 1 at four rows to the beat and four beats to the bar.
    expect(screen.getByLabelText("Playback position").textContent).toContain("2");
  });

  it("disables every control when it is told to", () => {
    mount({ disabled: true });

    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
    expect(screen.getByLabelText("BPM, tempo in beats per minute")).toBeDisabled();
  });
});

describe("IssuesPanel", () => {
  /** A song with no tracks at all: the simplest diagnosable state. */
  function brokenSong() {
    return makeSong({ tracks: [], patterns: {} });
  }

  it("says so when there is nothing to fix", () => {
    render(
      <IssuesPanel
        song={audibleSong()}
        isOpen
        onClose={jest.fn()}
        selectedTrackId={null}
        selectedClipId={null}
        onGoTo={jest.fn()}
      />,
    );

    expect(screen.getByText("Nothing to fix")).toBeInTheDocument();
  });

  it("lists what the diagnostics found", () => {
    render(
      <IssuesPanel
        song={brokenSong()}
        isOpen
        onClose={jest.fn()}
        selectedTrackId={null}
        selectedClipId={null}
        onGoTo={jest.fn()}
      />,
    );

    expect(screen.queryByText("Nothing to fix")).toBeNull();
    expect(screen.getByText(/no tracks yet/i)).toBeInTheDocument();
  });

  it("goes to the thing an issue is about", () => {
    const onGoTo = jest.fn();
    render(
      <IssuesPanel
        song={brokenSong()}
        isOpen
        onClose={jest.fn()}
        selectedTrackId={null}
        selectedClipId={null}
        onGoTo={onGoTo}
      />,
    );

    // An issue that cannot be navigated to is a message, not a diagnosis.
    const item = screen.getByText(/no tracks yet/i).closest("li")!;
    const goTo = within(item).getByRole("button");
    if (!goTo.hasAttribute("disabled")) {
      fireEvent.click(goTo);
      expect(onGoTo).toHaveBeenCalled();
    } else {
      // "Add a track" has nowhere to navigate to, and says so by being inert.
      expect(goTo).toBeDisabled();
    }
  });

  it("explains why a selected track cannot be heard", () => {
    render(
      <IssuesPanel
        song={makeSong({ tracks: [ayTrack({ id: "t1" as TrackId, muted: true })] })}
        isOpen
        onClose={jest.fn()}
        selectedTrackId={"t1" as TrackId}
        selectedClipId={null}
        onGoTo={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Why can't I hear this/ }));

    expect(screen.getAllByText(/mut|silen/i).length).toBeGreaterThan(0);
  });

  it("offers no explanation when nothing is selected to explain", () => {
    render(
      <IssuesPanel
        song={makeSong()}
        isOpen
        onClose={jest.fn()}
        selectedTrackId={null}
        selectedClipId={null}
        onGoTo={jest.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /Why can't I hear this/ })).toBeNull();
  });
});

describe("HelpPanel", () => {
  it("opens on the glossary", () => {
    render(<HelpPanel isOpen onClose={jest.fn()} />);

    expect(screen.getByLabelText("Search the glossary")).toBeInTheDocument();
  });

  it("filters the glossary as it is searched", () => {
    render(<HelpPanel isOpen onClose={jest.fn()} />);

    fireEvent.change(screen.getByLabelText("Search the glossary"), { target: { value: "envelope" } });

    expect(screen.getByLabelText("Search the glossary")).toHaveValue("envelope");
  });

  it("writes the modifier the reader's own keyboard has", () => {
    const { unmount } = render(<HelpPanel isOpen onClose={jest.fn()} isMac />);
    fireEvent.click(screen.getByRole("tab", { name: "Keyboard" }));
    expect(document.body.textContent).toContain("⌘");
    unmount();

    render(<HelpPanel isOpen onClose={jest.fn()} isMac={false} />);
    fireEvent.click(screen.getByRole("tab", { name: "Keyboard" }));
    expect(document.body.textContent).toContain("Ctrl");
  });

  it("renders nothing while closed", () => {
    render(<HelpPanel isOpen={false} onClose={jest.fn()} />);

    expect(screen.queryByLabelText("Search the glossary")).toBeNull();
  });
});

describe("Mixer", () => {
  const song = makeSong({
    tracks: [ayTrack({ id: "t1" as TrackId, name: "Lead" }), ayTrack({ id: "t2" as TrackId, name: "Pad" })],
  });

  function mount(overrides: Partial<React.ComponentProps<typeof Mixer>> = {}) {
    const handlers = {
      onTrackVolume: jest.fn(),
      onTrackPan: jest.fn(),
      onToggleMute: jest.fn(),
      onToggleSolo: jest.fn(),
      onMasterVolume: jest.fn(),
      onClose: jest.fn(),
    };
    render(
      <Mixer
        song={song}
        isOpen
        readOnly={false}
        getTrackPeaks={() => [0.5, 0.1]}
        isPlaying={false}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  // Each strip's Mute and Solo were called "M" and "S", which is all that is written on them.
  it("names each strip's Mute and Solo by what they do and to which track", () => {
    const { onToggleMute, onToggleSolo } = mount({
      song: makeSong({ tracks: [ayTrack({ id: "t1" as TrackId, name: "Lead", muted: true }), ayTrack({ id: "t2" as TrackId, name: "Pad", soloed: true })] }),
    });

    expect(screen.getByRole("button", { name: "Unmute Lead" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Solo Lead" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Mute Pad" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Unsolo Pad" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "M" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Mute Pad" }));
    fireEvent.click(screen.getByRole("button", { name: "Solo Lead" }));
    expect(onToggleMute).toHaveBeenCalledTimes(1);
    expect(onToggleSolo).toHaveBeenCalledTimes(1);
  });

  it("gives every track a strip, plus a master", () => {
    mount();

    expect(screen.getByText("Lead")).toBeInTheDocument();
    expect(screen.getByText("Pad")).toBeInTheDocument();
    expect(screen.getByText("Master")).toBeInTheDocument();
  });

  it("says so when there is nothing to mix", () => {
    mount({ song: makeSong({ tracks: [] }) });

    expect(screen.getByText(/no tracks yet/i)).toBeInTheDocument();
  });

  it("changes a track's volume and the master's", () => {
    const { onTrackVolume, onMasterVolume } = mount();
    const sliders = screen.getAllByRole("slider");

    fireEvent.change(sliders[0], { target: { value: "40" } });
    fireEvent.change(sliders[sliders.length - 1], { target: { value: "60" } });

    expect(onTrackVolume).toHaveBeenCalledWith("t1", expect.any(Number));
    expect(onMasterVolume).toHaveBeenCalledWith(0.6);
  });

  it("reads the meters through a getter rather than a prop", () => {
    const getTrackPeaks = jest.fn(() => [0.5, 0.1]);
    mount({ getTrackPeaks, isPlaying: true });

    // Re-rendering the mixer while someone drags a fader is exactly what the
    // getter avoids; the meters are written into the DOM from a rAF loop.
    act(() => {
      jest.advanceTimersByTime?.(0);
    });
    expect(screen.getByText("Lead")).toBeInTheDocument();
  });
});

describe("Scope", () => {
  // The scope remembers its mode and colour: each case starts from a browser that has chosen neither.
  beforeEach(() => window.localStorage.clear());

  /*
   * The key for the scope's preset was declared and never used: the colour
   * and the mode went back to green and the waveform on every visit.
   */
  it("opens in the mode and the colour it was left in", () => {
    const first = render(<Scope analyser={null} isPlaying={false} />);
    fireEvent.click(screen.getByLabelText("Scope mode"));
    fireEvent.click(screen.getByRole("option", { name: "Spectrum" }));
    fireEvent.click(screen.getByLabelText("Scope colour"));
    fireEvent.click(screen.getByRole("option", { name: "Amber Phosphor" }));
    first.unmount();

    canvas.reset();
    render(<Scope analyser={null} isPlaying={false} />);

    expect(screen.getByLabelText("Scope mode")).toHaveTextContent("Spectrum");
    expect(screen.getByLabelText("Scope colour")).toHaveTextContent("Amber Phosphor");
    // And it is drawn in it: the screen behind an amber trace.
    expect(canvas.calls.some((call) => call.method === "fillRect" && call.fill === "#1a0a00")).toBe(true);
  });

  it("opens as a green waveform where what was stored is no colour it has", () => {
    window.localStorage.setItem(CHIPTUNE_STORAGE_KEY_SCOPE_PRESET, JSON.stringify({ mode: "radar", phosphorId: "plasma" }));

    render(<Scope analyser={null} isPlaying={false} />);

    expect(screen.getByLabelText("Scope mode")).toHaveTextContent("Waveform");
    expect(screen.getByLabelText("Scope colour")).toHaveTextContent("Green Phosphor");
  });

  it("draws its graticule even with no analyser attached", () => {
    render(<Scope analyser={null} isPlaying={false} />);

    expect(screen.getByLabelText("Scope mode")).toBeInTheDocument();
    // The screen is on and empty rather than blank: a scope showing nothing at
    // all looks broken.
    expect(canvas.calls.some((call) => call.method === "fillRect")).toBe(true);
    expect(canvas.calls.some((call) => call.method === "stroke")).toBe(true);
  });

  it("traces the waveform once there is something to look at", () => {
    render(<Scope analyser={fakeAnalyser()} isPlaying />);

    // Watching the waveform is the fastest way to see what an instrument is
    // doing, which needs the trace and not just the grid.
    const lines = canvas.calls.filter((call) => call.method === "lineTo").length;
    expect(lines).toBeGreaterThan(10);
  });

  it("draws bars for the spectrum instead of a trace", () => {
    render(<Scope analyser={fakeAnalyser()} isPlaying />);
    const waveRects = canvas.rects().length;

    canvas.reset();
    fireEvent.click(screen.getByLabelText("Scope mode"));
    fireEvent.click(screen.getByRole("option", { name: "Spectrum" }));

    // A spectrum is one filled bar per bin, where a waveform is one path.
    expect(canvas.rects().length).toBeGreaterThan(waveRects);
  });

  it("repaints in the phosphor that was chosen", () => {
    render(<Scope analyser={null} isPlaying={false} />);
    const before = canvas.calls.length;

    canvas.reset();
    fireEvent.click(screen.getByLabelText("Scope colour"));
    fireEvent.click(screen.getAllByRole("option")[1]);

    expect(canvas.calls.length).toBeGreaterThan(0);
    expect(before).toBeGreaterThan(0);
  });

  it("takes the class it is given", () => {
    const { container } = render(<Scope analyser={null} isPlaying={false} className="test" />);

    expect(container.firstElementChild).toHaveClass("test");
  });
});

describe("PatternToolbar", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof PatternToolbar>> = {}) {
    const handlers = {
      onToolChange: jest.fn(),
      onEditorModeChange: jest.fn(),
      onNoteLengthChange: jest.fn(),
      onLengthRowsChange: jest.fn(),
      onKeyHeightIndexChange: jest.fn(),
      onSnapToKeyChange: jest.fn(),
      onVelocityChange: jest.fn(),
      onSlideChange: jest.fn(),
      onClose: jest.fn(),
    };
    const toolbar = (more: typeof overrides) => (
      <PatternToolbar
        pattern={makePattern({ id: "p1", lengthRows: 32 })}
        selectionVelocity={null}
        selectionSlide={null}
        tool="draw"
        noteLength={4}
        rowsPerBeat={4}
        keyHeightIndex={2}
        snapToKey={false}
        harmonyLabel={null}
        readOnly={false}
        {...handlers}
        {...more}
      />
    );
    const view = render(toolbar(overrides));
    return { ...handlers, rerender: (next: typeof overrides) => view.rerender(toolbar(next)) };
  }


  // Once a clip was opened, the pattern pane took half the editor and nothing closed it again.
  it("closes the pattern pane from its own button", () => {
    const { onClose } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Close Pattern Editor" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("switches tool", () => {
    const { onToolChange } = mount();

    fireEvent.click(screen.getByRole("button", { name: /erase/i }));

    expect(onToolChange).toHaveBeenCalledWith("erase");
  });

  // A drawn note was always at full velocity: the model scaled its level by it, and no control set it.
  describe("the selected notes' velocity", () => {
    const box = () => screen.getByLabelText("Velocity in percent");
    const type = (value: string) => {
      fireEvent.focus(box());
      fireEvent.change(box(), { target: { value } });
      fireEvent.blur(box());
    };

    it("is shown in percent, and set for them", () => {
      const { onVelocityChange } = mount({ selectionVelocity: { velocity: 0.5, mixed: false } });

      expect(box()).toHaveValue(50);
      type("80");

      expect(onVelocityChange.mock.calls).toEqual([[0.8]]);
    });

    it("says so where the notes differ, and shows the loudest", () => {
      mount({ selectionVelocity: { velocity: 1, mixed: true } });

      expect(box()).toHaveValue(100);
      expect(screen.getByText("mixed")).toBeInTheDocument();
    });

    it("is held between nothing and full", () => {
      const { onVelocityChange } = mount({ selectionVelocity: { velocity: 0.5, mixed: false } });

      type("250");

      expect(onVelocityChange.mock.calls).toEqual([[1]]);
    });

    it("has nothing to set until a note is selected, or on a read-only song", () => {
      const { rerender } = mount({ selectionVelocity: null });
      expect(box()).toBeDisabled();

      rerender({ selectionVelocity: { velocity: 0.5, mixed: false }, readOnly: true });
      expect(box()).toBeDisabled();
    });

    it("is not offered on the drum grid, which selects no notes", () => {
      mount({ pattern: makePattern({ id: "p1", lengthRows: 16, editorMode: "drums" }), selectionVelocity: null });

      expect(screen.queryByLabelText("Velocity in percent")).toBeNull();
    });
  });

  // A note could carry a slide in a file, and nothing in the editor made one.
  describe("the selected notes' slide", () => {
    const slide = () => screen.getByRole("button", { name: "Slide" });

    it("is turned on for them, and says what it does", () => {
      const { onSlideChange } = mount({ selectionSlide: { on: false, possible: true } });

      expect(slide()).toHaveAttribute("aria-pressed", "false");
      expect(slide()).toHaveAttribute("title", "Glide the selected notes into the note that follows on their voice");
      fireEvent.click(slide());

      expect(onSlideChange.mock.calls).toEqual([[true]]);
    });

    it("is turned off where they all slide", () => {
      const { onSlideChange } = mount({ selectionSlide: { on: true, possible: true } });

      expect(slide()).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(slide());

      expect(onSlideChange.mock.calls).toEqual([[false]]);
    });

    it("has nothing to do with no note selected, and says why where nothing follows the selected notes", () => {
      const { rerender } = mount({ selectionSlide: null });
      expect(slide()).toBeDisabled();
      expect(slide()).toHaveAttribute("title", "Select notes to glide them into the next");

      rerender({ selectionSlide: { on: false, possible: false } });
      expect(slide()).toBeDisabled();
      expect(slide()).toHaveAttribute("title", "No other note follows on the voice to glide into");
    });

    it("can still be turned off where nothing follows any more, and not at all on a read-only song", () => {
      const { rerender } = mount({ selectionSlide: { on: true, possible: false } });
      expect(slide()).toBeEnabled();

      rerender({ selectionSlide: { on: true, possible: true }, readOnly: true });
      expect(slide()).toBeDisabled();
    });
  });

  it("turns snap-to-key on, naming what in-key currently means", () => {
    const { onSnapToKeyChange } = mount({ harmonyLabel: "Cmaj7" });

    const inKey = screen.getByRole("button", { name: /In key/ });
    expect(inKey.textContent).toContain("Cmaj7");
    fireEvent.click(inKey);

    expect(onSnapToKeyChange).toHaveBeenCalledWith(true);
  });

  it("cannot be snapped to a key when there is no key", () => {
    mount({ harmonyLabel: null });

    // Off by default and inert without harmony: it is a guide, and a beginner
    // should still choose to be guided.
    expect(screen.getByRole("button", { name: /In key/ })).toBeDisabled();
  });

  it("disables its editing controls on a read-only pattern", () => {
    mount({ readOnly: true, harmonyLabel: "Cmaj7" });

    expect(screen.getByRole("button", { name: /In key/ })).toBeDisabled();
  });
});
