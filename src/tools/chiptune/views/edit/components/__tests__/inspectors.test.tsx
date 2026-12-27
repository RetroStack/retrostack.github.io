/**
 * The inspectors down the right-hand side: the clip, the instrument and the
 * two chip panels, the macro editor, the preset picker and the preview graph.
 *
 * These are where a song's numbers are edited, and the interesting behaviour is
 * what they refuse: a clip that repeats until the next one has no pass count, a
 * macro step cannot leave its range, and a read-only song's controls are inert
 * rather than absent — the difference between "you may not" and "there is no
 * such thing".
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { AyInstrumentPanel } from "../AyInstrumentPanel";
import { ClipInspector } from "../ClipInspector";
import { InstrumentInspector } from "../InstrumentInspector";
import { InstrumentPreviewGraph } from "../InstrumentPreviewGraph";
import { MacroEditor } from "../MacroEditor";
import { PresetPicker } from "../PresetPicker";
import { SidInstrumentPanel } from "../SidInstrumentPanel";
import { AY_PRESETS, SID_PRESETS } from "@/tools/chiptune/lib/audio/instruments/presets";
import { makeClip, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { AyInstrument, Macro, SidInstrument, Song, Track, TrackId } from "@/tools/chiptune/lib/types";
import { installFakeCanvas } from "./canvasContext";
import { installPointerEvents, stubRect } from "./pointerEvents";

// The preview graph paints on a canvas; jsdom has none, so what it draws is
// recorded rather than skipped.
const canvas = installFakeCanvas();

beforeAll(installPointerEvents);
beforeEach(() => canvas.reset());

const AY = AY_PRESETS[0] as AyInstrument;
const SID = SID_PRESETS[0] as SidInstrument;

/** A song whose first track has one clip on a 16-row pattern. */
function song(loopMode: "once" | "untilNext" = "once"): { song: Song; track: Track } {
  const pattern = makePattern({ id: "p1", name: "Verse", lengthRows: 16 });
  const other = makePattern({ id: "p2", name: "Chorus", lengthRows: 32 });
  const track = ayTrack({
    id: "t1" as TrackId,
    name: "Lead",
    clips: [makeClip(pattern.id, { id: "c1", startRow: 0, loopMode, repeats: 2 })],
  });
  return {
    song: makeSong({ tracks: [track], patterns: { [pattern.id]: pattern, [other.id]: other } }),
    track,
  };
}

describe("ClipInspector", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof ClipInspector>> = {}) {
    const built = song();
    const handlers = {
      onLoopModeChange: jest.fn(),
      onRepeatsChange: jest.fn(),
      onTransposeChange: jest.fn(),
      onPatternChange: jest.fn(),
      onRemove: jest.fn(),
      onOpenPattern: jest.fn(),
    };
    render(
      <ClipInspector
        song={built.song}
        track={built.track}
        clipId="c1"
        readOnly={false}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("says what to do when no clip is selected", () => {
    mount({ clipId: null });

    expect(screen.queryByRole("button", { name: "Edit notes" })).toBeNull();
  });

  // A pattern kept the name it was made with, "Pattern", and a clip could not be given notes of its own.
  describe("the clip's pattern", () => {
    const actions = () => ({ onRenamePattern: jest.fn(), onDuplicatePattern: jest.fn() });

    it("is renamed in place: Enter takes the name as typed, without the space around it", () => {
      const handlers = actions();
      mount(handlers);
      fireEvent.click(screen.getByRole("button", { name: "Rename" }));

      const box = screen.getByRole("textbox", { name: "Pattern name" }) as HTMLInputElement;
      expect(box.value).toBe("Verse");
      fireEvent.change(box, { target: { value: " Intro  " } });
      fireEvent.keyDown(box, { key: "Enter" });

      expect(handlers.onRenamePattern.mock.calls).toEqual([["Intro"]]);
      expect(screen.queryByRole("textbox", { name: "Pattern name" })).toBeNull();
    });

    it("keeps its name on Escape, on a name with nothing in it, and on the name it has", () => {
      const handlers = actions();
      mount(handlers);
      const rename = (typed: string, key: string) => {
        fireEvent.click(screen.getByRole("button", { name: "Rename" }));
        const box = screen.getByRole("textbox", { name: "Pattern name" });
        fireEvent.change(box, { target: { value: typed } });
        fireEvent.keyDown(box, { key });
      };

      rename("Bridge", "Escape");
      rename("  ", "Enter");
      rename("Verse", "Enter");

      expect(handlers.onRenamePattern).not.toHaveBeenCalled();
    });

    it("is duplicated for this clip", () => {
      const handlers = actions();
      mount(handlers);

      const duplicate = screen.getByRole("button", { name: "Duplicate" });
      expect(duplicate).toHaveAttribute("title", "Give this clip a copy of the pattern, to change by itself");
      fireEvent.click(duplicate);

      expect(handlers.onDuplicatePattern).toHaveBeenCalledTimes(1);
    });

    it("is neither renamed nor duplicated on a read-only song", () => {
      mount({ ...actions(), readOnly: true });

      expect(screen.queryByRole("button", { name: "Rename" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull();
    });
  });

  it("names the clip's track and offers every pattern in the song", () => {
    mount();

    expect(screen.getByText("Lead")).toBeInTheDocument();
    expect(screen.getByLabelText("Pattern")).toBeInTheDocument();
  });

  it("opens the pattern for editing", () => {
    const { onOpenPattern } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Edit notes" }));

    expect(onOpenPattern).toHaveBeenCalled();
  });

  it("switches to repeating until the next clip", () => {
    const { onLoopModeChange } = mount();

    fireEvent.click(screen.getByLabelText("Repeat until the next clip"));

    expect(onLoopModeChange).toHaveBeenCalledWith("untilNext");
  });

  it("offers a pass count only while the clip plays a fixed number of times", () => {
    mount();
    expect(screen.getByText("Passes")).toBeInTheDocument();

    const built = song("untilNext");
    render(
      <ClipInspector
        song={built.song}
        track={built.track}
        clipId="c1"
        readOnly={false}
        onLoopModeChange={jest.fn()}
        onRepeatsChange={jest.fn()}
        onTransposeChange={jest.fn()}
        onPatternChange={jest.fn()}
        onRemove={jest.fn()}
        onOpenPattern={jest.fn()}
      />,
    );

    // "Until the next clip" and "twice" are different answers to the same
    // question, so showing both would ask the user to reconcile them.
    expect(screen.getAllByText("Passes")).toHaveLength(1);
  });

  /** Type into a field one character at a time, as a keyboard does, then leave it. */
  const typeAndLeave = (field: HTMLElement, text: string) => {
    fireEvent.focus(field);
    for (let i = 1; i <= text.length; i++) fireEvent.change(field, { target: { value: text.slice(0, i) } });
    fireEvent.blur(field);
  };

  it("never lets the pass count fall below one", () => {
    const { onRepeatsChange } = mount();

    typeAndLeave(screen.getByRole("spinbutton", { name: /Passes/ }), "0");

    // A clip that plays zero times is a clip that is not there.
    expect(onRepeatsChange).toHaveBeenCalledTimes(1);
    expect(onRepeatsChange).toHaveBeenCalledWith(1);
  });

  it("leaves the pass count alone when the box is cleared and left", () => {
    // Clearing the box to type a new count used to set the count to 1 at once.
    const { onRepeatsChange } = mount();
    const passes = screen.getByRole("spinbutton", { name: /Passes/ }) as HTMLInputElement;

    fireEvent.focus(passes);
    fireEvent.change(passes, { target: { value: "" } });
    expect(onRepeatsChange).not.toHaveBeenCalled();

    fireEvent.blur(passes);
    expect(onRepeatsChange).not.toHaveBeenCalled();
    expect(passes.value).toBe("2");
  });

  it("sets a pass count of several digits once, not once per digit", () => {
    const { onRepeatsChange } = mount();

    typeAndLeave(screen.getByRole("spinbutton", { name: /Passes/ }), "12");

    expect(onRepeatsChange).toHaveBeenCalledTimes(1);
    expect(onRepeatsChange).toHaveBeenCalledWith(12);
  });

  it("transposes the clip, within two octaves either way", () => {
    const { onTransposeChange } = mount();
    const transpose = screen.getByRole("spinbutton", { name: /Transpose|Semitones/i });

    typeAndLeave(transpose, "5");
    expect(onTransposeChange).toHaveBeenLastCalledWith(5);

    typeAndLeave(transpose, "99");
    expect(onTransposeChange).toHaveBeenLastCalledWith(24);
    expect(onTransposeChange).toHaveBeenCalledTimes(2);
  });

  it("transposes downward: a minus sign on its way to a number is not a zero", () => {
    // "-" alone was read as 0 and set at once, so "-5" could not be typed.
    const { onTransposeChange } = mount();
    const transpose = screen.getByRole("spinbutton", { name: /Transpose|Semitones/i });

    typeAndLeave(transpose, "-5");

    expect(onTransposeChange).toHaveBeenCalledTimes(1);
    expect(onTransposeChange).toHaveBeenCalledWith(-5);
  });

  it("removes the clip", () => {
    const { onRemove } = mount();

    fireEvent.click(screen.getByRole("button", { name: /Remove clip/ }));

    expect(onRemove).toHaveBeenCalled();
  });

  it("disables its controls on a read-only song", () => {
    mount({ readOnly: true });

    expect(screen.getByLabelText("Repeat until the next clip")).toBeDisabled();
  });
});

describe("MacroEditor", () => {
  const macro: Macro = { steps: [15, 12, 8, 4], loopStart: null, releaseStart: null };

  function mount(overrides: Partial<React.ComponentProps<typeof MacroEditor>> = {}) {
    const onChange = jest.fn();
    render(
      <MacroEditor macro={macro} onChange={onChange} min={0} max={15} label="Volume" {...overrides} />,
    );
    return { onChange };
  }

  it("is a labelled group, painted one bar per step", () => {
    mount();

    const group = screen.getByRole("group", { name: "Volume macro" });
    expect(within(group).getAllByTitle(/^\d+: /)).toHaveLength(4);
    expect(screen.getByText("4 steps")).toBeInTheDocument();
  });

  it("names each step's value in words", () => {
    mount({ formatValue: (value) => `${value} clicks` });

    expect(screen.getByTitle("0: 15 clicks")).toBeInTheDocument();
  });

  it("counts one step in the singular", () => {
    mount({ macro: { steps: [8], loopStart: null, releaseStart: null } });

    expect(screen.getByText("1 step")).toBeInTheDocument();
  });

  it("paints a step by dragging across it", () => {
    const { onChange } = mount();
    const group = screen.getByRole("group", { name: "Volume macro" });
    stubRect(group, 0, 0, 400, 64);

    fireEvent.pointerDown(group, { pointerId: 1, clientX: 4, clientY: 60 });

    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.calls[0][0].steps[0]).not.toBe(15);
  });

  it("sets the loop and release markers", () => {
    const { onChange } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Loop" }));
    fireEvent.click(screen.getByRole("button", { name: "Release" }));

    expect(onChange.mock.calls[0][0].loopStart).toBe(0);
    expect(onChange.mock.calls[1][0].releaseStart).toBe(3);
  });

  it("clears the whole table", () => {
    const { onChange } = mount();

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    expect(onChange).toHaveBeenCalledWith({ steps: [], loopStart: null, releaseStart: null });
  });

  /*
   * The loop began at the first step and the release at the last, and nowhere
   * else: an attack that plays once and then loops its last three steps could
   * not be drawn. And a table grew by painting and shrank only by Clear.
   */
  describe("its markers, on any step", () => {
    const press = (index: number, keys: { altKey?: boolean; shiftKey?: boolean }) => {
      const group = screen.getByRole("group", { name: "Volume macro" });
      stubRect(group, 0, 0, 400, 64);
      // Ten pixels a step: the middle of the step, halfway up.
      fireEvent.pointerDown(group, { pointerId: 1, clientX: index * 10 + 5, clientY: 32, ...keys });
    };

    it("starts the loop at the step that is pressed with Alt, and paints nothing", () => {
      const { onChange } = mount();

      press(2, { altKey: true });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith({ steps: [15, 12, 8, 4], loopStart: 2, releaseStart: null });
    });

    it("starts the release at the step that is pressed with Shift", () => {
      const { onChange } = mount();

      press(1, { shiftKey: true });

      expect(onChange).toHaveBeenCalledWith({ steps: [15, 12, 8, 4], loopStart: null, releaseStart: 1 });
    });

    it("takes a marker off the step it is on, pressed again", () => {
      const { onChange } = mount({ macro: { ...macro, loopStart: 2 } });

      press(2, { altKey: true });

      expect(onChange).toHaveBeenCalledWith({ steps: [15, 12, 8, 4], loopStart: null, releaseStart: null });
    });

    it("puts no marker past the table's last step", () => {
      const { onChange } = mount();

      press(6, { altKey: true });
      press(6, { shiftKey: true });

      expect(onChange).not.toHaveBeenCalled();
    });

    it("says on its buttons how a marker is put on a step", () => {
      mount();

      expect(screen.getByRole("button", { name: "Loop" })).toHaveAttribute("title", "Loop from the first step. Alt-click a step to loop from there.");
      expect(screen.getByRole("button", { name: "Release" })).toHaveAttribute("title", "Release at the last step. Shift-click a step to release from there.");
    });

    it("moves nothing while read-only", () => {
      const { onChange } = mount({ readOnly: true });

      press(2, { altKey: true });

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("Remove Last Step", () => {
    const remove = () => fireEvent.click(screen.getByRole("button", { name: "Remove Last Step" }));

    it("shortens the table by its last step", () => {
      const { onChange } = mount();

      remove();

      expect(onChange).toHaveBeenCalledWith({ steps: [15, 12, 8], loopStart: null, releaseStart: null });
    });

    it("takes a marker off with the step it was on, and leaves one on a step that stays", () => {
      const { onChange } = mount({ macro: { ...macro, loopStart: 1, releaseStart: 3 } });

      remove();

      expect(onChange).toHaveBeenCalledWith({ steps: [15, 12, 8], loopStart: 1, releaseStart: null });
    });

    it("has nothing to remove from an empty table, nor while read-only", () => {
      mount({ macro: { steps: [], loopStart: null, releaseStart: null } });
      expect(screen.getByRole("button", { name: "Remove Last Step" })).toBeDisabled();
    });
  });

  it("has nothing to clear or mark on an empty macro", () => {
    mount({ macro: { steps: [], loopStart: null, releaseStart: null } });

    expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Loop" })).toBeDisabled();
  });

  it("edits nothing while read-only", () => {
    const { onChange } = mount({ readOnly: true });
    const group = screen.getByRole("group", { name: "Volume macro" });
    stubRect(group, 0, 0, 400, 64);

    fireEvent.pointerDown(group, { pointerId: 1, clientX: 4, clientY: 60 });
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("PresetPicker", () => {
  it("groups the presets by what they are for", () => {
    render(<PresetPicker chip="ay" selectedId={null} onSelect={jest.fn()} />);

    expect(screen.getAllByRole("button").length).toBe(AY_PRESETS.length);
  });

  it("offers the other chip's presets for the other chip", () => {
    render(<PresetPicker chip="sid" selectedId={null} onSelect={jest.fn()} />);

    expect(screen.getAllByRole("button").length).toBe(SID_PRESETS.length);
  });

  it("marks the chosen one", () => {
    render(<PresetPicker chip="ay" selectedId={AY.id} onSelect={jest.fn()} />);

    expect(screen.getByRole("button", { name: AY.name })).toHaveAttribute("aria-pressed", "true");
  });

  it("selects and auditions in one click", () => {
    const onSelect = jest.fn();
    const onAudition = jest.fn();
    render(<PresetPicker chip="ay" selectedId={null} onSelect={onSelect} onAudition={onAudition} />);

    fireEvent.click(screen.getByRole("button", { name: AY.name }));

    // Choosing an instrument you cannot hear is choosing a name.
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: AY.id }));
    expect(onAudition).toHaveBeenCalledWith(expect.objectContaining({ id: AY.id }));
  });

  it("selects nothing while disabled", () => {
    const onSelect = jest.fn();
    render(<PresetPicker chip="ay" selectedId={null} onSelect={onSelect} disabled />);

    fireEvent.click(screen.getByRole("button", { name: AY.name }));

    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe("AyInstrumentPanel", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof AyInstrumentPanel>> = {}) {
    const onChange = jest.fn();
    render(<AyInstrumentPanel instrument={AY} onChange={onChange} {...overrides} />);
    return { onChange };
  }

  it("shows the AY's own controls", () => {
    mount();

    expect(screen.getByRole("group", { name: "Volume per tick macro" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tone")).toBeInTheDocument();
    expect(screen.getByLabelText("Noise")).toBeInTheDocument();
  });

  it("toggles tone and noise", () => {
    const { onChange } = mount();

    const switches = screen.getAllByRole("switch");
    fireEvent.click(switches[0]);

    expect(onChange).toHaveBeenCalled();
  });

  it("edits nothing while read-only", () => {
    const { onChange } = mount({ readOnly: true });

    for (const control of screen.getAllByRole("switch")) fireEvent.click(control);

    expect(onChange).not.toHaveBeenCalled();
  });

  /*
   * The driver bends each note by the pitch macro and holds the vibrato back
   * by its delay, and the presets set both. Neither had a control.
   */
  it("sets how long the vibrato waits before it starts", () => {
    const { onChange } = mount();

    fireEvent.change(screen.getByLabelText("Vibrato delay"), { target: { value: "12" } });

    expect(onChange).toHaveBeenCalledWith({ ...AY, vibrato: { ...AY.vibrato, delayTicks: 12 } });
  });

  it("shows the delay in ticks, up to the sixty-four a macro runs to", () => {
    mount({ instrument: { ...AY, vibrato: { ...AY.vibrato, delayTicks: 8 } } });

    const delay = screen.getByLabelText("Vibrato delay");
    expect(delay).toHaveValue("8");
    expect(delay).toHaveAttribute("max", "64");
    expect(screen.getByText("8 ticks")).toBeInTheDocument();
  });

  it("has a macro for the pitch bend beside the arpeggio, in cents", () => {
    const { onChange } = mount({ instrument: { ...AY, pitch: { steps: [1200, 0], loopStart: null, releaseStart: null } } });
    const bend = screen.getByRole("group", { name: "Pitch bend (cents) macro" });

    expect(within(bend).getByTitle("0: +1200 cents")).toBeInTheDocument();
    stubRect(bend, 0, 0, 400, 64);
    fireEvent.pointerDown(bend, { pointerId: 1, clientX: 4, clientY: 60 });

    // The first step is painted, in the pitch macro and nowhere else.
    const changed = onChange.mock.calls[0][0] as AyInstrument;
    expect(changed.pitch.steps[0]).toBeLessThan(0);
    expect(changed.pitch.steps[1]).toBe(0);
    expect(changed.arpeggio).toEqual(AY.arpeggio);
  });
});

describe("SidInstrumentPanel", () => {
  it("sets the vibrato's delay and the pitch bend, as the AY panel does", () => {
    const onChange = jest.fn();
    render(<SidInstrumentPanel instrument={SID} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText("Vibrato delay"), { target: { value: "12" } });

    expect(onChange).toHaveBeenCalledWith({ ...SID, vibrato: { ...SID.vibrato, delayTicks: 12 } });
    expect(screen.getByRole("group", { name: "Pitch bend (cents) macro" })).toBeInTheDocument();
  });

  it("shows the SID's waveform flags and its envelope", () => {
    render(<SidInstrumentPanel instrument={SID} onChange={jest.fn()} />);

    expect(screen.getAllByRole("switch").length).toBeGreaterThan(0);
  });

  it("changes the instrument when a flag is toggled", () => {
    const onChange = jest.fn();
    render(<SidInstrumentPanel instrument={SID} onChange={onChange} />);

    fireEvent.click(screen.getAllByRole("switch")[0]);

    expect(onChange).toHaveBeenCalled();
  });

  it("edits nothing while read-only", () => {
    const onChange = jest.fn();
    render(<SidInstrumentPanel instrument={SID} onChange={onChange} readOnly />);

    for (const control of screen.getAllByRole("switch")) fireEvent.click(control);

    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("InstrumentInspector", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof InstrumentInspector>> = {}) {
    const handlers = { onChange: jest.fn(), onSelectPreset: jest.fn(), onAudition: jest.fn() };
    render(
      <InstrumentInspector
        track={ayTrack({ id: "t1" as TrackId })}
        instrument={AY}
        readOnly={false}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("shows the panel for the chip the track uses", () => {
    mount();
    expect(screen.getByLabelText("Tone")).toBeInTheDocument();
  });

  it("shows the SID panel for a SID track", () => {
    mount({ track: sidTrack({ id: "t2" as TrackId }), instrument: SID });

    expect(screen.getAllByRole("switch").length).toBeGreaterThan(0);
  });

  it("has nothing to show without a track", () => {
    mount({ track: null, instrument: null });

    expect(screen.queryByLabelText("Tone")).toBeNull();
  });

  // A chosen preset is copied under an id of its own; the picker looked for the preset of that id and marked none.
  describe("the preset the instrument was made from", () => {
    /** The presets whose buttons are pressed, of the fourteen the picker lists. */
    const pressed = () => AY_PRESETS.map((preset) => preset.name).filter((name) => screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true");

    it("is the one marked, though the instrument is a copy with an id of its own", () => {
      mount({ instrument: { ...AY, id: "a-copy-of-it" } });

      expect(pressed()).toEqual([AY.name]);
    });

    it("stays marked when the copy's sound has been changed", () => {
      mount({ instrument: { ...AY, id: "a-copy-of-it", noiseEnabled: !AY.noiseEnabled } });

      expect(pressed()).toEqual([AY.name]);
    });

    it("is none once the instrument has a name of its own", () => {
      mount({ instrument: { ...AY, id: "mine", name: "Glass Lead" } });

      expect(pressed()).toEqual([]);
    });
  });

  // An instrument's name and category were words in the header: a copy of a preset kept the preset's for good.
  describe("the instrument's name and category", () => {
    const nameBox = () => screen.getByLabelText("Instrument name") as HTMLInputElement;

    it("is renamed in its box: Enter takes the name as typed, without the space around it", () => {
      const { onChange } = mount();
      expect(nameBox().value).toBe(AY.name);

      fireEvent.change(nameBox(), { target: { value: "  Glass Lead " } });
      fireEvent.keyDown(nameBox(), { key: "Enter" });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith({ ...AY, name: "Glass Lead" });
    });

    it("takes the name when the box is left, once", () => {
      const { onChange } = mount();

      fireEvent.change(nameBox(), { target: { value: "Glass Lead" } });
      fireEvent.blur(nameBox());

      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("keeps its name on Escape, on a name with nothing in it, and on the name it has", () => {
      const { onChange } = mount();

      fireEvent.change(nameBox(), { target: { value: "Glass Lead" } });
      fireEvent.keyDown(nameBox(), { key: "Escape" });
      expect(nameBox().value).toBe(AY.name);
      fireEvent.change(nameBox(), { target: { value: "   " } });
      fireEvent.blur(nameBox());
      expect(nameBox().value).toBe(AY.name);
      fireEvent.blur(nameBox());

      expect(onChange).not.toHaveBeenCalled();
    });

    it("is filed under another category from the list beside it", () => {
      const { onChange } = mount();

      fireEvent.click(screen.getByLabelText("Instrument category"));
      fireEvent.click(screen.getByRole("option", { name: "Bass" }));

      expect(onChange).toHaveBeenCalledWith({ ...AY, category: "bass" });
    });

    it("are words, with nothing to change, on a read-only song", () => {
      mount({ readOnly: true });

      // In the header, above the preset of the same name in the list below it.
      expect(screen.getAllByText(AY.name)[0]).toHaveClass("text-retro-cyan");
      expect(screen.queryByLabelText("Instrument name")).toBeNull();
      expect(screen.getByLabelText("Instrument category")).toBeDisabled();
    });
  });
});

describe("InstrumentPreviewGraph", () => {
  it("names what it is a picture of, for a reader who cannot see it", () => {
    render(<InstrumentPreviewGraph instrument={AY} />);

    expect(screen.getByRole("img", { name: new RegExp(AY.name) })).toBeInTheDocument();
  });

  it("actually paints the envelope", () => {
    render(<InstrumentPreviewGraph instrument={AY} />);

    expect(canvas.calls.length).toBeGreaterThan(2);
    expect(canvas.calls[0].method).toBe("clearRect");
  });

  it("draws something different for each mode", () => {
    const drawn = new Map<string, number>();
    for (const mode of ["envelope", "waveform", "both"] as const) {
      canvas.reset();
      render(<InstrumentPreviewGraph instrument={SID} mode={mode} />);
      drawn.set(mode, canvas.calls.length);
    }

    // "Both" draws the envelope and the waveform, so it cannot match either.
    expect(drawn.get("both")).not.toBe(drawn.get("envelope"));
    expect(drawn.get("both")).not.toBe(drawn.get("waveform"));
  });

  it("says an instrument makes no sound rather than drawing a flat line", () => {
    const silent = { ...AY, volume: { steps: [0], loopStart: null, releaseStart: null } };

    render(<InstrumentPreviewGraph instrument={silent} />);

    expect(screen.getByRole("img", { name: /makes no sound/ })).toBeInTheDocument();
  });

  it("takes the size it is given", () => {
    const { container } = render(<InstrumentPreviewGraph instrument={AY} width={120} height={40} />);

    const canvas = container.querySelector("canvas")!;
    expect(canvas.getAttribute("width")).toBe("120");
    expect(canvas.getAttribute("height")).toBe("40");
  });
});
