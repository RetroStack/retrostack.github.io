/**
 * The piano roll.
 *
 * `pianoRollGeometry` (35 tests) and `rollKeyboard` (38) are thoroughly tested
 * and, until now, no component used either in a test. What is asserted here is
 * the wiring: that a pointer at a pixel becomes the row and pitch the geometry
 * says, that the tools do different things with the same gesture, that a drag
 * is one undo entry, and that the note list is a real parallel interface to the
 * same edits rather than an accessibility gesture.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { PianoKeys } from "../PianoKeys";
import { PianoRoll } from "../PianoRoll";
import { PianoRollCanvas, VOICE_COLORS } from "../PianoRollCanvas";
import { PianoRollNoteList } from "../PianoRollNoteList";
import { PianoRollSurface } from "../PianoRollSurface";
import {
  DEFAULT_TOP_PITCH,
  DEFAULT_VISIBLE_PITCHES,
  noteRect,
  pitchToY,
  rowToX,
  type PianoRollScale,
} from "@/tools/chiptune/lib/pianoRollGeometry";
import { makeNote, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import type { Pattern, SongTempo } from "@/tools/chiptune/lib/types";
import { installFakeCanvas } from "./canvasContext";
import { installPointerEvents, stubRect } from "./pointerEvents";

// The roll paints its grid and its notes on a canvas; jsdom has none, so the
// drawing is recorded instead of being skipped.
const canvas = installFakeCanvas();

beforeAll(() => {
  installPointerEvents();
});

beforeEach(() => canvas.reset());

const SCALE: PianoRollScale = {
  pixelsPerRow: 8,
  keyHeight: 10,
  topPitch: DEFAULT_TOP_PITCH,
  visiblePitches: DEFAULT_VISIBLE_PITCHES,
};

const TEMPO: SongTempo = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 };

/** A pattern with two notes, one at row 0 and one at row 8. */
function pattern(): Pattern {
  return makePattern({
    id: "p1",
    lengthRows: 32,
    notes: [
      makeNote({ id: "n1", startRow: 0, lengthRows: 4, pitch: 60 }),
      makeNote({ id: "n2", startRow: 8, lengthRows: 4, pitch: 64 }),
    ],
  });
}

/** The client coordinates of a (row, pitch) on a surface stubbed at the origin. */
function pointAt(row: number, pitch: number) {
  return { clientX: rowToX(row, SCALE) + 1, clientY: pitchToY(pitch, SCALE) + 1 };
}

describe("PianoRollSurface", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof PianoRollSurface>> = {}) {
    const handlers = {
      onSelectNotes: jest.fn(),
      onAddNote: jest.fn(),
      onMoveNote: jest.fn(),
      onResizeNote: jest.fn(),
      onEraseNote: jest.fn(),
      onAudition: jest.fn(),
      onDragStart: jest.fn(),
      onDragEnd: jest.fn(),
    };
    render(
      <PianoRollSurface
        pattern={pattern()}
        scale={SCALE}
        tool="draw"
        snapDivision={4}
        defaultLengthRows={4}
        readOnly={false}
        {...handlers}
        {...overrides}
      />,
    );
    const surface = screen.getByTestId("piano-roll-surface");
    stubRect(surface);
    return { surface, ...handlers };
  }

  it("draws a note at the row and pitch that were clicked", () => {
    const { surface, onAddNote } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(16, 55) });

    expect(onAddNote).toHaveBeenCalledWith(16, 55, 4);
  });

  it("sounds the note it just drew", () => {
    const { surface, onAudition } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(16, 55) });

    // Placing a note silently makes the roll a spreadsheet.
    expect(onAudition).toHaveBeenCalledWith(55);
  });

  it("snaps a drawn note to the division", () => {
    const { surface, onAddNote } = mount({ snapDivision: 8 });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(19, 55) });

    expect(onAddNote.mock.calls[0][0] % 8).toBe(0);
  });

  it("selects an existing note instead of drawing over it", () => {
    const { surface, onSelectNotes, onAddNote } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(1, 60) });

    expect(onSelectNotes).toHaveBeenCalledWith(["n1"], false);
    expect(onAddNote).not.toHaveBeenCalled();
  });

  it("adds to the selection when shift is held", () => {
    const { surface, onSelectNotes } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, shiftKey: true, ...pointAt(1, 60) });

    expect(onSelectNotes).toHaveBeenCalledWith(["n1"], true);
  });

  it("erases with the erase tool, and only where there is a note", () => {
    const { surface, onEraseNote, onAddNote } = mount({ tool: "erase" });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(1, 60) });
    expect(onEraseNote).toHaveBeenCalledWith("n1");

    fireEvent.pointerDown(surface, { button: 0, pointerId: 2, ...pointAt(20, 40) });
    expect(onEraseNote).toHaveBeenCalledTimes(1);
    expect(onAddNote).not.toHaveBeenCalled();
  });

  it("clears the selection when the select tool starts a marquee on empty space", () => {
    const { surface, onSelectNotes, onAddNote } = mount({ tool: "select" });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(20, 40) });

    expect(onSelectNotes).toHaveBeenCalledWith([], false);
    expect(onAddNote).not.toHaveBeenCalled();
  });

  it("keeps the selection when a marquee starts with shift held", () => {
    const { surface, onSelectNotes } = mount({ tool: "select" });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, shiftKey: true, ...pointAt(20, 40) });

    expect(onSelectNotes).not.toHaveBeenCalled();
  });

  it("moves a note, as one undo entry", () => {
    const { surface, onMoveNote, onDragStart, onDragEnd } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(1, 60) });
    fireEvent.pointerMove(surface, { pointerId: 1, ...pointAt(9, 62) });
    fireEvent.pointerMove(surface, { pointerId: 1, ...pointAt(13, 62) });
    fireEvent.pointerUp(surface, { pointerId: 1 });

    expect(onMoveNote).toHaveBeenCalled();
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("resizes from the note's right-hand handle rather than moving it", () => {
    const { surface, onResizeNote, onMoveNote } = mount();

    // The handle is the larger of a third of a row and six pixels' worth, so
    // at 8px per row it starts three-quarters of a row before the end.
    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(3.5, 60) });
    fireEvent.pointerMove(surface, { pointerId: 1, ...pointAt(12, 60) });

    expect(onResizeNote).toHaveBeenCalled();
    expect(onMoveNote).not.toHaveBeenCalled();
  });

  it("selects but does not edit a read-only pattern", () => {
    const { surface, onSelectNotes, onAddNote, onMoveNote } = mount({ readOnly: true });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, ...pointAt(1, 60) });
    fireEvent.pointerMove(surface, { pointerId: 1, ...pointAt(9, 62) });
    expect(onSelectNotes).toHaveBeenCalledWith(["n1"], false);
    expect(onMoveNote).not.toHaveBeenCalled();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 2, ...pointAt(20, 40) });
    expect(onAddNote).not.toHaveBeenCalled();
  });

  it("ignores anything but the primary button", () => {
    const { surface, onAddNote } = mount();

    fireEvent.pointerDown(surface, { button: 2, pointerId: 1, ...pointAt(16, 55) });

    expect(onAddNote).not.toHaveBeenCalled();
  });

});

describe("PianoKeys", () => {
  it("draws a key per visible pitch", () => {
    render(<PianoKeys scale={SCALE} onAudition={() => {}} />);

    expect(screen.getAllByRole("button")).toHaveLength(DEFAULT_VISIBLE_PITCHES);
  });

  it("names each key so it can be played from the keyboard", () => {
    render(<PianoKeys scale={SCALE} onAudition={() => {}} />);

    expect(screen.getByRole("button", { name: "Play C-5" })).toBeInTheDocument();
  });

  it("sounds the key that was pressed", () => {
    const onAudition = jest.fn();
    render(<PianoKeys scale={SCALE} onAudition={onAudition} />);

    fireEvent.pointerDown(screen.getByRole("button", { name: "Play C-5" }));

    expect(onAudition).toHaveBeenCalledWith(72);
  });

  it("announces nothing on a read-only song, where the keys do nothing", () => {
    render(<PianoKeys scale={SCALE} />);

    // Sixty buttons announcing "Play C-7" and producing no sound is worse than
    // sixty unnamed ones.
    expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
  });

  it("lights the pitches that are sounding", () => {
    const { container } = render(
      <PianoKeys scale={SCALE} activePitches={new Set([72])} onAudition={() => {}} />,
    );

    expect(container.innerHTML).toContain("retro-cyan");
  });
});

describe("PianoRollNoteList", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof PianoRollNoteList>> = {}) {
    const handlers = {
      onSelectNotes: jest.fn(),
      onAddNote: jest.fn(() => "n3"),
      onMoveNote: jest.fn(),
      onResizeNote: jest.fn(),
      onEraseNote: jest.fn(),
      onAudition: jest.fn(),
    };
    render(
      <PianoRollNoteList
        pattern={pattern()}
        scale={SCALE}
        tempo={TEMPO}
        snapRows={4}
        defaultLengthRows={4}
        readOnly={false}
        selectedNoteIds={new Set()}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("is a listbox with one option per note", () => {
    mount();

    const list = screen.getByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(2);
  });

  it("names each note in words rather than as coordinates", () => {
    mount();

    // The list is the roll's parallel interface, so the name has to carry
    // pitch, position and length — the three things the picture shows.
    const [first] = screen.getAllByRole("option");
    expect(first.getAttribute("aria-label")).toMatch(/C-4|60/);
  });

  it("takes no pointer events, because the surface above owns the mouse", () => {
    mount();

    // Two layers over one canvas: this one owns the keyboard, the surface owns
    // the pointer. Both listening would double every gesture.
    expect(screen.getByRole("listbox")).toHaveClass("pointer-events-none");
  });

  it("focuses the first note when the list is focused", () => {
    const { onAudition } = mount();
    const list = screen.getByRole("listbox");

    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: "ArrowDown" });

    expect(list.getAttribute("aria-activedescendant")).toBeTruthy();
    // Hearing the note is most of what makes keyboard editing usable.
    expect(onAudition).toHaveBeenCalled();
  });

  it("moves the focused note with the arrow keys", () => {
    const { onMoveNote } = mount();
    const list = screen.getByRole("listbox");

    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: "ArrowRight" });

    expect(onMoveNote).toHaveBeenCalled();
  });

  it("resizes it when shift is held, which is the same key with a modifier", () => {
    const { onResizeNote, onMoveNote } = mount();
    const list = screen.getByRole("listbox");

    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: "ArrowRight", shiftKey: true });

    expect(onResizeNote).toHaveBeenCalled();
    expect(onMoveNote).not.toHaveBeenCalled();
  });

  it("adds a note after the focused one on Enter", () => {
    const { onAddNote } = mount();
    const list = screen.getByRole("listbox");

    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: "Enter" });

    expect(onAddNote).toHaveBeenCalled();
  });

  it("erases the focused note", () => {
    const { onEraseNote } = mount();
    const list = screen.getByRole("listbox");

    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: "Delete" });

    expect(onEraseNote).toHaveBeenCalled();
  });

  it("announces what it did, for a screen reader", () => {
    mount();

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("edits nothing on a read-only pattern", () => {
    const { onMoveNote, onEraseNote } = mount({ readOnly: true });
    const list = screen.getByRole("listbox");

    fireEvent.focus(list);
    fireEvent.keyDown(list, { key: "ArrowRight" });
    fireEvent.keyDown(list, { key: "Delete" });

    expect(onMoveNote).not.toHaveBeenCalled();
    expect(onEraseNote).not.toHaveBeenCalled();
  });
});

describe("PianoRollCanvas", () => {
  function draw(props: Partial<React.ComponentProps<typeof PianoRollCanvas>> = {}) {
    return render(
      <PianoRollCanvas
        pattern={pattern()}
        scale={SCALE}
        rowsPerBeat={4}
        rowsPerBar={16}
        voiceOf={() => 0}
        selectedNoteIds={new Set()}
        harmonySpans={[]}
        {...props}
      />,
    );
  }

  it("paints the background and then every note", () => {
    draw();

    // Two notes on top of the background and the key rows: a roll that draws
    // the grid and no notes looks like an empty pattern.
    const rects = canvas.rects();
    expect(rects.length).toBeGreaterThan(2);
    expect(canvas.calls[0].method).toBe("clearRect");
  });

  it("fills a softer note fainter than one at full velocity", () => {
    const notes = [makeNote({ id: "loud", startRow: 0, lengthRows: 4, pitch: 60, velocity: 1 }), makeNote({ id: "soft", startRow: 8, lengthRows: 4, pitch: 64, velocity: 0.25 })];
    draw({ pattern: makePattern({ id: "p1", lengthRows: 32, notes }) });

    const fills = canvas.calls.filter((call) => call.method === "fillRect").map((call) => call.fill);
    expect(fills).toContain(`${VOICE_COLORS[0]}cc`);
    expect(fills).toContain(`${VOICE_COLORS[0]}6d`);
  });

  // A slide was a number in the file and nothing on the roll: a note that glides looked like one that does not.
  it("draws a slide as a line from the note to the pitch it glides to", () => {
    draw();
    const plain = canvas.calls.filter((call) => call.method === "lineTo").length;

    canvas.reset();
    // The first note, at C-4, glides up four semitones over its four rows.
    draw({ slides: new Map([["n1", 4]]) });

    const lines = canvas.calls.filter((call) => call.method === "lineTo");
    expect(lines).toHaveLength(plain + 1);
    const start = canvas.calls[canvas.calls.indexOf(lines[lines.length - 1]) - 1];
    const from = noteRect(pattern().notes[0], SCALE);
    expect(start).toMatchObject({ method: "moveTo", args: [from.x, from.y + from.height / 2] });
    // To the end of the note, four keys up.
    expect(lines[lines.length - 1].args).toEqual([from.x + from.width, from.y + from.height / 2 - 4 * SCALE.keyHeight]);
  });

  it("draws a note that was dropped differently from one that plays", () => {
    draw({ voiceOf: () => 0 });
    const played = canvas.calls.length;

    canvas.reset();
    // -1 means the voice allocator dropped it; it is outlined rather than
    // filled, so a note the chip cannot play does not look like one it can.
    draw({ voiceOf: () => -1 });

    expect(canvas.calls.length).not.toBe(played);
  });

  it("survives a canvas the browser refused to allocate", () => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: () => null,
    });

    expect(() => draw()).not.toThrow();

    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: getContext });
  });

  it("sizes its canvas from the pattern and the scale", () => {
    const { container } = render(
      <PianoRollCanvas
        pattern={pattern()}
        scale={SCALE}
        rowsPerBeat={4}
        rowsPerBar={16}
        voiceOf={() => -1}
        selectedNoteIds={new Set(["n1"])}
        harmonySpans={[]}
      />,
    );

    const canvas = container.querySelector("canvas")!;
    // The canvas's own pixel size, not a CSS size: it is drawn into directly.
    expect(canvas.getAttribute("width")).toBe(String(rowToX(32, SCALE)));
    expect(canvas).toHaveAttribute("aria-hidden", "true");
  });
});

describe("PianoRoll", () => {
  const song = makeSong({ patterns: { p1: pattern() } });

  function mount(overrides: Partial<React.ComponentProps<typeof PianoRoll>> = {}) {
    return render(
      <PianoRoll
        song={song}
        clipStartRow={0}
        pattern={pattern()}
        scale={SCALE}
        tempo={TEMPO}
        rowsPerBeat={4}
        rowsPerBar={16}
        tool="draw"
        snapDivision={4}
        snapRows={4}
        defaultLengthRows={4}
        readOnly={false}
        selectedNoteIds={new Set()}
        onSelectNotes={jest.fn()}
        onAddNote={jest.fn(() => "n3")}
        onMoveNote={jest.fn()}
        onResizeNote={jest.fn()}
        onEraseNote={jest.fn()}
        onAudition={jest.fn()}
        onScrollPitch={jest.fn()}
        onDragStart={jest.fn()}
        onDragEnd={jest.fn()}
        {...overrides}
      />,
    );
  }

  it("puts the keys, the canvas, the pointer surface and the note list together", () => {
    mount();

    expect(screen.getByTestId("piano-roll")).toBeInTheDocument();
    expect(screen.getByTestId("piano-roll-surface")).toBeInTheDocument();
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Play/ }).length).toBeGreaterThan(0);
  });

  it("leaves the keys unnamed on a read-only song, since they do nothing", () => {
    mount({ readOnly: true });

    expect(screen.queryByRole("button", { name: /^Play/ })).toBeNull();
  });

  /*
   * The roll is a window of sixty keys onto the whole keyboard, taller than
   * its pane. The wheel did two things at once: the pane scrolled, as any
   * tall thing does, and the window moved by two keys as well; and moving the
   * window set off the scroll that centres a clip's notes when it is opened.
   * Now it does one: the pane scrolls, and at either end of the pane the
   * window moves on, so the whole keyboard is still a wheel away.
   */
  describe("under the wheel", () => {
    /** The pane, scrolled to `top` of a roll 600 pixels tall in 300 pixels of pane. */
    function paneAt(top: number, onScrollPitch = jest.fn()) {
      mount({ onScrollPitch });
      const pane = screen.getByTestId("piano-roll");
      Object.defineProperty(pane, "clientHeight", { configurable: true, value: 300 });
      Object.defineProperty(pane, "scrollHeight", { configurable: true, value: 600 });
      pane.scrollTop = top;
      return { pane, onScrollPitch, surface: screen.getByTestId("piano-roll-surface") };
    }
    const wheel = (target: Element, deltaY: number) => {
      const event = new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event;
    };

    it("lets the pane scroll, and leaves the window alone, while there is pane left to scroll", () => {
      const { surface, onScrollPitch } = paneAt(150);

      const down = wheel(surface, 100);
      const up = wheel(surface, -100);

      expect(onScrollPitch).not.toHaveBeenCalled();
      expect([down.defaultPrevented, up.defaultPrevented]).toEqual([false, false]);
    });

    it("moves the window down, once, when the pane is at its bottom", () => {
      const { surface, onScrollPitch } = paneAt(300);

      const event = wheel(surface, 100);

      expect(onScrollPitch.mock.calls).toEqual([[-2]]);
      // Taken from the browser, which would otherwise scroll the page behind the roll.
      expect(event.defaultPrevented).toBe(true);
    });

    it("moves the window up, once, when the pane is at its top", () => {
      const { surface, onScrollPitch } = paneAt(0);

      wheel(surface, -100);

      expect(onScrollPitch.mock.calls).toEqual([[2]]);
    });

    /*
     * The help lists Mod+Wheel as Zoom. The roll let such a wheel go by, so
     * the browser zoomed the whole page instead.
     */
    const zoomWheel = (target: Element, deltaY: number, held: { ctrlKey?: boolean; metaKey?: boolean } = { ctrlKey: true }, deltaMode = 0) => {
      const event = new WheelEvent("wheel", { deltaY, deltaMode, ...held, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event;
    };

    it("zooms in for a wheel up with Ctrl or Cmd held, out for a wheel down, and moves no pitch window", () => {
      const onZoom = jest.fn();
      const onScrollPitch = jest.fn();
      mount({ onZoom, onScrollPitch });
      const surface = screen.getByTestId("piano-roll-surface");

      const up = zoomWheel(surface, -100);
      zoomWheel(surface, 100);
      zoomWheel(surface, -100, { metaKey: true });

      expect(onZoom.mock.calls).toEqual([[1], [-1], [1]]);
      // Kept from the browser, which would zoom the whole page.
      expect(up.defaultPrevented).toBe(true);
      expect(onScrollPitch).not.toHaveBeenCalled();
    });

    it("takes a wheel that counts in lines as one that counts in pixels", () => {
      const onZoom = jest.fn();
      mount({ onZoom });

      // Three lines a notch, as one browser reports a wheel.
      zoomWheel(screen.getByTestId("piano-roll-surface"), 3, { ctrlKey: true }, 1);

      expect(onZoom.mock.calls).toEqual([[-1]]);
    });

    it("adds up a trackpad's pinch, which arrives as many small wheels, into steps", () => {
      const onZoom = jest.fn();
      mount({ onZoom });
      const surface = screen.getByTestId("piano-roll-surface");

      // Each is kept from the browser, though none is yet a step.
      const first = zoomWheel(surface, -10);
      zoomWheel(surface, -10);
      zoomWheel(surface, -10);
      expect(first.defaultPrevented).toBe(true);
      expect(onZoom).not.toHaveBeenCalled();

      zoomWheel(surface, -10);
      expect(onZoom.mock.calls).toEqual([[1]]);
    });

    it("leaves a wheel with nothing held to the pane, as before", () => {
      const onZoom = jest.fn();
      mount({ onZoom });
      // A pane with roll left to scroll, both ways.
      const pane = screen.getByTestId("piano-roll");
      Object.defineProperty(pane, "clientHeight", { configurable: true, value: 300 });
      Object.defineProperty(pane, "scrollHeight", { configurable: true, value: 600 });
      pane.scrollTop = 150;

      const event = zoomWheel(screen.getByTestId("piano-roll-surface"), -100, {});

      expect(onZoom).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
    });
  });

  it("stays where it was scrolled to when the window moves, and goes to a clip's notes only when one is opened", () => {
    const view = mount();
    const pane = screen.getByTestId("piano-roll");
    Object.defineProperty(pane, "clientHeight", { configurable: true, value: 300 });
    pane.scrollTop = 123;

    view.rerender(
      <PianoRoll
        song={song}
        clipStartRow={0}
        pattern={pattern()}
        scale={{ ...SCALE, topPitch: SCALE.topPitch - 2 }}
        tempo={TEMPO}
        rowsPerBeat={4}
        rowsPerBar={16}
        tool="draw"
        snapDivision={4}
        snapRows={4}
        defaultLengthRows={4}
        readOnly={false}
        selectedNoteIds={new Set()}
        onSelectNotes={jest.fn()}
        onAddNote={jest.fn(() => "n3")}
        onMoveNote={jest.fn()}
        onResizeNote={jest.fn()}
        onEraseNote={jest.fn()}
        onAudition={jest.fn()}
        onScrollPitch={jest.fn()}
        onDragStart={jest.fn()}
        onDragEnd={jest.fn()}
      />,
    );

    expect(pane.scrollTop).toBe(123);
  });
});
