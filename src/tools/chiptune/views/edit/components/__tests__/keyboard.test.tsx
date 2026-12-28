/**
 * The piano keys, the drum grid and a macro's table, without a mouse.
 *
 * Sixty piano keys were sixty stops for Tab and played only under a pointer.
 * The drum grid's cells were a stop each, sixty-four of them to a bar. A
 * macro's steps could be painted and nothing else.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { DrumGrid } from "../DrumGrid";
import { EditGestureProvider } from "../editGesture";
import { MacroEditor } from "../MacroEditor";
import { PianoKeys } from "../PianoKeys";
import { DRUM_LANES, stepCount } from "@/tools/chiptune/lib/drumGrid";
import { makePattern } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { DEFAULT_TOP_PITCH, DEFAULT_VISIBLE_PITCHES, type PianoRollScale } from "@/tools/chiptune/lib/pianoRollGeometry";
import { midiToName } from "@/tools/chiptune/lib/theory/pitch";
import type { Macro, SongTempo } from "@/tools/chiptune/lib/types";

const SCALE: PianoRollScale = { pixelsPerRow: 8, keyHeight: 10, topPitch: DEFAULT_TOP_PITCH, visiblePitches: DEFAULT_VISIBLE_PITCHES };
const TEMPO: SongTempo = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 };

describe("the piano keys", () => {
  const key = (pitch: number) => screen.getByRole("button", { name: `Play ${midiToName(pitch)}` });
  const stops = () => screen.getAllByRole("button").filter((button) => button.tabIndex === 0);
  const lowest = DEFAULT_TOP_PITCH - DEFAULT_VISIBLE_PITCHES + 1;

  it("are one stop for Tab, on a C in the middle of what is shown", () => {
    render(<PianoKeys scale={SCALE} onAudition={jest.fn()} />);

    expect(stops()).toHaveLength(1);
    const stop = Number(stops()[0]!.dataset.pitch);
    expect(stop % 12).toBe(0);
    expect(Math.abs(stop - (DEFAULT_TOP_PITCH + lowest) / 2)).toBeLessThanOrEqual(6);
  });

  it("move the focus a semitone with the arrows, up to the higher note, and an octave with Page Up", () => {
    render(<PianoKeys scale={SCALE} onAudition={jest.fn()} />);
    const start = Number(stops()[0]!.dataset.pitch);
    stops()[0]!.focus();

    fireEvent.keyDown(key(start), { key: "ArrowUp" });
    expect(key(start + 1)).toHaveFocus();
    // The stop follows, so Tab comes back to the key that was left.
    expect(stops()).toEqual([key(start + 1)]);

    fireEvent.keyDown(key(start + 1), { key: "ArrowDown" });
    fireEvent.keyDown(key(start), { key: "ArrowDown" });
    expect(key(start - 1)).toHaveFocus();

    fireEvent.keyDown(key(start - 1), { key: "PageUp" });
    expect(key(start + 11)).toHaveFocus();
  });

  it("stop at the highest and lowest key shown", () => {
    render(<PianoKeys scale={SCALE} onAudition={jest.fn()} />);
    stops()[0]!.focus();

    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    expect(key(DEFAULT_TOP_PITCH)).toHaveFocus();
    fireEvent.keyDown(key(DEFAULT_TOP_PITCH), { key: "ArrowUp" });
    expect(key(DEFAULT_TOP_PITCH)).toHaveFocus();

    fireEvent.keyDown(key(DEFAULT_TOP_PITCH), { key: "End" });
    expect(key(lowest)).toHaveFocus();
    fireEvent.keyDown(key(lowest), { key: "PageDown" });
    expect(key(lowest)).toHaveFocus();
  });

  it("play the focused key with Enter and with Space, once each", () => {
    const onAudition = jest.fn();
    render(<PianoKeys scale={SCALE} onAudition={onAudition} />);
    const start = Number(stops()[0]!.dataset.pitch);

    // A button's Enter is a key going down and then a click: the note is played by the first only.
    fireEvent.keyDown(key(start), { key: "Enter" });
    fireEvent.click(key(start));
    expect(onAudition.mock.calls).toEqual([[start]]);

    fireEvent.keyDown(key(start), { key: " " });
    expect(onAudition.mock.calls).toEqual([[start], [start]]);
  });

  it("play once under a pointer, as before: the press, and not the click that follows it", () => {
    const onAudition = jest.fn();
    render(<PianoKeys scale={SCALE} onAudition={onAudition} />);

    fireEvent.pointerDown(key(72));
    fireEvent.click(key(72));

    expect(onAudition.mock.calls).toEqual([[72]]);
  });

  it("are no stop at all on a song that is not edited", () => {
    render(<PianoKeys scale={SCALE} />);

    expect(screen.getAllByRole("button", { hidden: true }).filter((button) => button.tabIndex === 0)).toEqual([]);
  });
});

describe("the drum grid", () => {
  const cell = (lane: number, step: number) => screen.getByRole("button", { name: `${DRUM_LANES[lane]!.name}, step ${step}` });
  const cellStops = () => screen.getAllByRole("button", { name: /, step \d+$/ }).filter((button) => button.tabIndex === 0);
  const mount = (readOnly = false) =>
    render(<DrumGrid pattern={makePattern({ id: "p1", lengthRows: 16 })} tempo={TEMPO} chip="ay" readOnly={readOnly} onAddNote={jest.fn()} onEraseNote={jest.fn()} onAudition={jest.fn()} />);

  it("is one stop for Tab among its cells, and a drum's name is still its own", () => {
    mount();

    expect(cellStops()).toEqual([cell(0, 1)]);
    expect(screen.getByRole("button", { name: DRUM_LANES[0]!.name }).tabIndex).toBe(0);
  });

  it("moves across the steps and between the drums with the arrows", () => {
    mount();
    cell(0, 1).focus();

    fireEvent.keyDown(cell(0, 1), { key: "ArrowRight" });
    expect(cell(0, 2)).toHaveFocus();
    expect(cellStops()).toEqual([cell(0, 2)]);

    fireEvent.keyDown(cell(0, 2), { key: "ArrowDown" });
    expect(cell(1, 2)).toHaveFocus();

    fireEvent.keyDown(cell(1, 2), { key: "ArrowLeft" });
    fireEvent.keyDown(cell(1, 1), { key: "ArrowUp" });
    expect(cell(0, 1)).toHaveFocus();
  });

  it("stays in the grid at its first and last cell, and leaves a drum's name button alone", () => {
    mount();
    const lastLane = DRUM_LANES.length - 1;
    cell(0, 1).focus();

    fireEvent.keyDown(cell(0, 1), { key: "ArrowLeft" });
    fireEvent.keyDown(cell(0, 1), { key: "ArrowUp" });
    expect(cell(0, 1)).toHaveFocus();

    // Sixteen rows at four to the beat: sixteen steps to a drum.
    const lastStep = stepCount(makePattern({ lengthRows: 16 }), TEMPO.rowsPerBeat);
    fireEvent.keyDown(cell(0, 1), { key: "End" });
    expect(cell(lastLane, lastStep)).toHaveFocus();
    fireEvent.keyDown(cell(lastLane, lastStep), { key: "ArrowRight" });
    expect(cell(lastLane, lastStep)).toHaveFocus();

    // An arrow on the name of a drum is not the grid's: the focus stays on the name.
    const name = screen.getByRole("button", { name: DRUM_LANES[1]!.name });
    name.focus();
    fireEvent.keyDown(name, { key: "ArrowRight" });
    expect(name).toHaveFocus();
  });

  it("makes the cell that took the focus the stop, so Tab comes back to it", () => {
    mount();

    fireEvent.focus(cell(2, 3));

    expect(cellStops()).toEqual([cell(2, 3)]);
  });
});

describe("a macro's table", () => {
  const start: Macro = { steps: [15, 12, 8, 4], loopStart: null, releaseStart: 3 };
  const onChange = jest.fn();
  const heard = { start: jest.fn(), end: jest.fn() };

  function Host({ macro = start, ...props }: Partial<React.ComponentProps<typeof MacroEditor>>) {
    const [held, setHeld] = useState(macro);
    return (
      <EditGestureProvider value={heard}>
        <MacroEditor
          macro={held}
          onChange={(next) => {
            onChange(next);
            setHeld(next);
          }}
          min={0}
          max={15}
          label="Volume"
          {...props}
        />
      </EditGestureProvider>
    );
  }
  const table = () => screen.getByRole("slider", { name: "Volume steps" });
  const press = (key: string) => fireEvent.keyDown(table(), { key });

  beforeEach(() => {
    onChange.mockClear();
    heard.start.mockClear();
    heard.end.mockClear();
  });

  it("is one stop that reads the step it is on", () => {
    render(<Host formatValue={(value) => `${value} of 15`} />);

    expect(table().tabIndex).toBe(0);
    expect(table()).toHaveAttribute("aria-valuemin", "0");
    expect(table()).toHaveAttribute("aria-valuemax", "15");
    expect(table()).toHaveAttribute("aria-valuenow", "15");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 0: 15 of 15");
  });

  it("picks a step with Left and Right, and changes nothing by it", () => {
    render(<Host />);

    press("ArrowRight");
    press("ArrowRight");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 2: 8");
    press("ArrowLeft");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 1: 12");
    press("ArrowLeft");
    press("ArrowLeft");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 0: 15");

    expect(onChange).not.toHaveBeenCalled();
  });

  it("says where the release and the loop start", () => {
    render(<Host macro={{ steps: [15, 12, 8, 4], loopStart: 1, releaseStart: 3 }} />);

    press("ArrowRight");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 1: 12, the loop starts here");
    press("ArrowRight");
    press("ArrowRight");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 3: 4, the release starts here");
  });

  it("changes the step it is on with Up and Down, and stops at the ends of the range", () => {
    render(<Host />);

    press("ArrowUp");
    expect(onChange).not.toHaveBeenCalled();

    press("ArrowRight");
    press("ArrowUp");
    expect(onChange).toHaveBeenLastCalledWith({ steps: [15, 13, 8, 4], loopStart: null, releaseStart: 3 });
    press("ArrowDown");
    press("ArrowDown");
    expect(onChange).toHaveBeenLastCalledWith({ steps: [15, 11, 8, 4], loopStart: null, releaseStart: 3 });
    expect(table()).toHaveAttribute("aria-valuenow", "11");
  });

  it("grows the table with Right on its last step, holding that step's value, up to the longest it may be", () => {
    render(<Host maxSteps={5} />);
    for (let step = 0; step < 3; step++) press("ArrowRight");

    press("ArrowRight");
    expect(onChange).toHaveBeenLastCalledWith({ steps: [15, 12, 8, 4, 4], loopStart: null, releaseStart: 3 });
    expect(table()).toHaveAttribute("aria-valuetext", "Step 4: 4");

    onChange.mockClear();
    press("ArrowRight");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("starts an empty table with Right, and says when there is nothing in it", () => {
    render(<Host macro={{ steps: [], loopStart: null, releaseStart: null }} />);
    expect(table()).toHaveAttribute("aria-valuetext", "No steps");

    press("ArrowRight");

    expect(onChange).toHaveBeenLastCalledWith({ steps: [0], loopStart: null, releaseStart: null });
    expect(table()).toHaveAttribute("aria-valuetext", "Step 0: 0");
  });

  it("takes the last step off with Delete, and the marker that was on it, as the button does", () => {
    render(<Host />);
    for (let step = 0; step < 3; step++) press("ArrowRight");

    press("Delete");

    expect(onChange).toHaveBeenLastCalledWith({ steps: [15, 12, 8], loopStart: null, releaseStart: null });
    // The step it was on is gone: it is on the one that is last now.
    expect(table()).toHaveAttribute("aria-valuetext", "Step 2: 8");
  });

  it("is one step of the history for a key held down", () => {
    render(<Host />);

    press("ArrowDown");
    press("ArrowDown");
    press("ArrowDown");
    expect(heard.start).toHaveBeenCalledTimes(1);
    expect(heard.end).not.toHaveBeenCalled();

    fireEvent.keyUp(table(), { key: "ArrowDown" });
    expect(heard.end).toHaveBeenCalledTimes(1);
  });

  it("opens no step of the history for a key that only picks a step", () => {
    render(<Host />);

    press("ArrowRight");

    expect(heard.start).not.toHaveBeenCalled();
  });

  it("is read, and not changed, where the instrument is not edited", () => {
    render(<Host readOnly />);

    press("ArrowRight");
    expect(table()).toHaveAttribute("aria-valuetext", "Step 1: 12");
    press("ArrowUp");
    press("Delete");
    for (let step = 0; step < 4; step++) press("ArrowRight");

    expect(onChange).not.toHaveBeenCalled();
    expect(heard.start).not.toHaveBeenCalled();
  });
});
