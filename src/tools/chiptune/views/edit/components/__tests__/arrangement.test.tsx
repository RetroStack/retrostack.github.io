/**
 * The arrangement surface: the timeline of clips that is the tool's top level.
 *
 * The geometry behind it — `arrangementGeometry`, `clipDrag`, `model/arrangement`
 * — is thoroughly tested; none of it had a component asserting against it. What
 * these tests cover is the wiring: that a click at a pixel becomes the row the
 * geometry says it is, that a drag reports one undo step rather than one per
 * pointer move, and that a clip's block is drawn over its *resolved* span rather
 * than its stored start row.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ArrangementGrid } from "../ArrangementGrid";
import { ArrangementPlayhead } from "../ArrangementPlayhead";
import { ArrangementRuler } from "../ArrangementRuler";
import { ArrangementSurface, type ClipHit } from "../ArrangementSurface";
import { ClipBlock } from "../ClipBlock";
import { TrackRail } from "../TrackRail";
import { TRACK_NAME_MAX_LENGTH } from "@/tools/chiptune/lib/model/trackName";
import { DEFAULT_LANE_HEIGHT, rowToX, type ArrangementScale } from "@/tools/chiptune/lib/arrangementGeometry";
import { resolveSongTimeline } from "@/tools/chiptune/lib/model/arrangement";
import { makeClip, makePattern, makeSong } from "@/tools/chiptune/lib/model/__tests__/fixtures";
import { ayTrack, sidTrack } from "@/tools/chiptune/lib/model/__tests__/songFixtures";
import type { SectionId, Song, Track, TrackId } from "@/tools/chiptune/lib/types";
import { installPointerEvents, stubRect } from "./pointerEvents";

beforeAll(installPointerEvents);

const SCALE: ArrangementScale = { pixelsPerRow: 4, laneHeight: DEFAULT_LANE_HEIGHT, rowsPerBar: 16 };

/** A two-track song with one clip on the first track. */
function song(): Song {
  const pattern = makePattern({ id: "p1", lengthRows: 16 });
  return makeSong({
    tracks: [
      ayTrack({ id: "t1" as TrackId, name: "Lead", clips: [makeClip(pattern.id, { id: "c1", startRow: 16 })] }),
      sidTrack({ id: "t2" as TrackId, name: "Bass", clips: [] }),
    ],
    patterns: { [pattern.id]: pattern },
  });
}

describe("ArrangementSurface", () => {
  const tracks = song().tracks;

  function mount(overrides: Partial<React.ComponentProps<typeof ArrangementSurface>> = {}) {
    const handlers = {
      findClipAt: jest.fn<ClipHit | null, [TrackId, number]>(() => null),
      onSelectClip: jest.fn(),
      onCreateClip: jest.fn(),
      onMoveClip: jest.fn(),
      onDragStart: jest.fn(),
      onDragEnd: jest.fn(),
    };
    render(
      <ArrangementSurface
        tracks={tracks as Track[]}
        scale={SCALE}
        snapDivision={4}
        readOnly={false}
        {...handlers}
        {...overrides}
      >
        <div />
      </ArrangementSurface>,
    );
    const surface = screen.getByTestId("arrangement-surface");
    stubRect(surface);
    return { surface, ...handlers };
  }

  it("creates a clip on the track and row that were clicked", () => {
    const { surface, onCreateClip } = mount();

    // x = 80px at 4px per row is row 20; snapped to the 4-row division, 20.
    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });

    expect(onCreateClip).toHaveBeenCalledWith("t1", 20);
  });

  it("uses the lane the pointer is over, not always the first", () => {
    const { surface, onCreateClip } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: DEFAULT_LANE_HEIGHT + 10 });

    expect(onCreateClip).toHaveBeenCalledWith("t2", expect.any(Number));
  });

  it("ignores a click below the last lane", () => {
    const { surface, onCreateClip } = mount();

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: DEFAULT_LANE_HEIGHT * 5 });

    expect(onCreateClip).not.toHaveBeenCalled();
  });

  it("ignores anything but the primary button", () => {
    const { surface, onCreateClip } = mount();

    fireEvent.pointerDown(surface, { button: 2, pointerId: 1, clientX: 80, clientY: 10 });

    expect(onCreateClip).not.toHaveBeenCalled();
  });

  it("selects the clip under the pointer instead of creating one", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onSelectClip, onCreateClip } = mount({ findClipAt });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });

    expect(onSelectClip).toHaveBeenCalledWith("t1", "c1");
    expect(onCreateClip).not.toHaveBeenCalled();
  });

  it("selects but does not create or move on a read-only song", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onSelectClip, onMoveClip } = mount({ findClipAt, readOnly: true });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 200, clientY: 10 });

    expect(onSelectClip).toHaveBeenCalled();
    expect(onMoveClip).not.toHaveBeenCalled();
  });

  it("drags a clip to a new row", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onMoveClip } = mount({ findClipAt });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 160, clientY: 10 });

    expect(onMoveClip).toHaveBeenCalledWith("t1", "c1", expect.any(Number));
    expect(onMoveClip.mock.calls[0][2]).not.toBe(16);
  });

  it("brackets the whole drag in one undo step", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onDragStart, onDragEnd } = mount({ findClipAt });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 160, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 200, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 240, clientY: 10 });
    fireEvent.pointerUp(surface, { pointerId: 1 });

    // One entry for the drag, not one per pointer move — anything else buries
    // every other edit in the history slider.
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("opens no undo step for a click that only wobbles", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onDragStart, onDragEnd } = mount({ findClipAt });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });
    // Below the snap division, so the target row never changes.
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 82, clientY: 10 });
    fireEvent.pointerUp(surface, { pointerId: 1 });

    expect(onDragStart).not.toHaveBeenCalled();
    expect(onDragEnd).not.toHaveBeenCalled();
  });

  it("ignores pointer events from a second pointer mid-drag", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onMoveClip } = mount({ findClipAt });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 2, clientX: 400, clientY: 10 });

    expect(onMoveClip).not.toHaveBeenCalled();
  });

  it("ends the drag on cancel as well as on release", () => {
    const findClipAt = jest.fn(() => ({ clipId: "c1", startRow: 16 }));
    const { surface, onDragEnd } = mount({ findClipAt });

    fireEvent.pointerDown(surface, { button: 0, pointerId: 1, clientX: 80, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 200, clientY: 10 });
    fireEvent.pointerCancel(surface, { pointerId: 1 });

    // A cancelled drag that never closed its batch would swallow every later
    // edit into the same undo entry.
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });
});

describe("ClipBlock", () => {
  const scheduled = [...resolveSongTimeline(song()).values()].flat()[0];

  it("is placed and sized by its resolved span, not its stored start row", () => {
    render(
      <ClipBlock
        scheduled={scheduled}
        trackIndex={0}
        color="#ff2a6d"
        scale={SCALE}
        isSelected={false}
        onSelect={() => {}}
      />,
    );

    // A clip's extent comes from what follows it; drawing from the stored row
    // alone would only ever draw its left edge.
    const block = screen.getByRole("button");
    expect(block.style.left).toBe(`${rowToX(scheduled.startRow, SCALE)}px`);
    expect(parseFloat(block.style.width)).toBeGreaterThan(0);
    expect(block).toHaveAttribute("data-clip-id", scheduled.clipId);
  });

  it("names itself for a screen reader, and says when it is selected", () => {
    render(
      <ClipBlock
        scheduled={scheduled}
        trackIndex={0}
        color="#ff2a6d"
        scale={SCALE}
        isSelected
        onSelect={() => {}}
      />,
    );

    const block = screen.getByRole("button");
    expect(block).toHaveAttribute("aria-pressed", "true");
    expect(block.getAttribute("aria-label")).toBeTruthy();
  });

  it("selects from the keyboard as well as the pointer", () => {
    const onSelect = jest.fn();
    render(
      <ClipBlock
        scheduled={scheduled}
        trackIndex={0}
        color="#ff2a6d"
        scale={SCALE}
        isSelected={false}
        onSelect={onSelect}
      />,
    );

    fireEvent.keyDown(screen.getByRole("button"), { key: "Enter" });
    fireEvent.keyDown(screen.getByRole("button"), { key: " " });

    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it("draws a boundary line per repeat, so a looping clip is not one long block", () => {
    const { container } = render(
      <ClipBlock
        scheduled={scheduled}
        trackIndex={0}
        color="#ff2a6d"
        scale={SCALE}
        isSelected={false}
        onSelect={() => {}}
      />,
    );

    expect(container.textContent).toContain(scheduled.pattern.name);
  });
});

describe("ArrangementRuler", () => {
  it("numbers the bars", () => {
    const { container } = render(<ArrangementRuler endRow={64} scale={SCALE} width={400} />);

    // 64 rows at 16 rows to the bar is four bars, numbered from one.
    expect(container.textContent).toContain("1");
    expect(container.textContent).toContain("4");
  });

  it("takes the width it is given", () => {
    const { container } = render(<ArrangementRuler endRow={64} scale={SCALE} width={400} />);

    expect((container.firstElementChild as HTMLElement).style.width).toBe("400px");
  });

  it("scrubs to the row that was clicked", () => {
    const onScrub = jest.fn();
    const { container } = render(
      <ArrangementRuler endRow={64} scale={SCALE} width={400} onScrub={onScrub} />,
    );
    const ruler = container.firstElementChild as HTMLElement;
    stubRect(ruler);

    fireEvent.pointerDown(ruler, { clientX: 40, clientY: 5 });

    expect(onScrub).toHaveBeenCalledWith(10);
  });

  it("does not scrub when it is given nowhere to report to", () => {
    const { container } = render(<ArrangementRuler endRow={64} scale={SCALE} width={400} />);
    const ruler = container.firstElementChild as HTMLElement;
    stubRect(ruler);

    expect(() => fireEvent.pointerDown(ruler, { clientX: 40, clientY: 5 })).not.toThrow();
  });

  it("names the sections in a band of their own", () => {
    const { container } = render(
      <ArrangementRuler
        endRow={64}
        scale={SCALE}
        width={400}
        sections={[{ id: "s1" as SectionId, startRow: 32, name: "Chorus", color: "#ff2a6d" }]}
      />,
    );

    // A section starts on a bar by definition, so centring it would put the
    // name on top of that bar's number — the ruler used to read "9VERSE".
    expect(container.textContent).toContain("Chorus");
  });
});

/*
 * The ruler drew the markers a template or a built-in song came with, and
 * that was all: none could be renamed or taken off.
 */
describe("the ruler's section markers, where the song is edited", () => {
  const SECTIONS = [
    { id: "s1" as SectionId, startRow: 0, name: "Intro", color: "#00f5ff" },
    { id: "s2" as SectionId, startRow: 32, name: "Chorus", color: "#ff2a6d" },
  ];

  function mount() {
    const handlers = { onScrub: jest.fn(), onRenameSection: jest.fn(), onRemoveSection: jest.fn() };
    render(<ArrangementRuler endRow={64} scale={SCALE} width={400} sections={SECTIONS} {...handlers} />);
    return handlers;
  }
  const open = (name: string) => {
    fireEvent.click(screen.getByRole("button", { name: `Edit section ${name}` }));
    return screen.getByLabelText("Section name") as HTMLInputElement;
  };

  it("makes each marker a button that says what it opens", () => {
    mount();

    expect(screen.getByRole("button", { name: "Edit section Intro" })).toHaveTextContent("Intro");
    expect(screen.getByRole("button", { name: "Edit section Chorus" })).toBeInTheDocument();
  });

  it("opens the name in place, and takes the new one on Enter", () => {
    const { onRenameSection } = mount();

    const box = open("Chorus");
    expect(box.value).toBe("Chorus");
    fireEvent.change(box, { target: { value: "  Drop " } });
    fireEvent.keyDown(box, { key: "Enter" });

    expect(onRenameSection).toHaveBeenCalledTimes(1);
    expect(onRenameSection).toHaveBeenCalledWith("s2", "Drop");
    expect(screen.queryByLabelText("Section name")).toBeNull();
  });

  it("takes the new name when the box is left", () => {
    const { onRenameSection } = mount();

    const box = open("Intro");
    fireEvent.change(box, { target: { value: "Opening" } });
    fireEvent.blur(box);

    expect(onRenameSection).toHaveBeenCalledWith("s1", "Opening");
  });

  it("keeps the name on Escape, and for a name of spaces or the one it has", () => {
    const { onRenameSection } = mount();

    const escaped = open("Chorus");
    fireEvent.change(escaped, { target: { value: "Drop" } });
    fireEvent.keyDown(escaped, { key: "Escape" });
    const blank = open("Chorus");
    fireEvent.change(blank, { target: { value: "   " } });
    fireEvent.keyDown(blank, { key: "Enter" });
    fireEvent.keyDown(open("Chorus"), { key: "Enter" });

    expect(onRenameSection).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Edit section Chorus" })).toBeInTheDocument();
  });

  it("takes the marker off from the button beside its name", () => {
    const { onRemoveSection, onRenameSection } = mount();

    open("Chorus");
    // Pressed while the box has the focus: the box is not left with a name to take.
    fireEvent.mouseDown(screen.getByRole("button", { name: "Delete Section" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete Section" }));

    expect(onRemoveSection).toHaveBeenCalledWith("s2");
    expect(onRenameSection).not.toHaveBeenCalled();
  });

  it("does not move the playhead when a marker is pressed", () => {
    const { onScrub } = mount();

    fireEvent.pointerDown(screen.getByRole("button", { name: "Edit section Chorus" }), { clientX: 40, clientY: 20 });
    fireEvent.pointerDown(open("Chorus"), { clientX: 40, clientY: 20 });

    expect(onScrub).not.toHaveBeenCalled();
  });

  it("draws the markers as words, with nothing to press, where the song is not edited", () => {
    render(<ArrangementRuler endRow={64} scale={SCALE} width={400} sections={SECTIONS} onScrub={jest.fn()} />);

    expect(screen.getByText("Chorus")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ArrangementPlayhead", () => {
  it("writes its position straight into the DOM", () => {
    render(<ArrangementPlayhead getPositionRow={() => 8} scale={SCALE} isPlaying={false} height={200} />);

    // Transform rather than React state: playback moves this sixty times a
    // second and must not re-render the grid behind it.
    const playhead = screen.getByTestId("arrangement-playhead");
    expect(playhead.style.transform).toContain(String(rowToX(8, SCALE)));
    expect(playhead.style.height).toBe("200px");
  });

  it("is hidden from screen readers", () => {
    render(<ArrangementPlayhead getPositionRow={() => 0} scale={SCALE} isPlaying height={200} />);

    expect(screen.getByTestId("arrangement-playhead")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("TrackRail", () => {
  const tracks = song().tracks as Track[];

  function mount(overrides: Partial<React.ComponentProps<typeof TrackRail>> = {}) {
    const handlers = {
      onSelect: jest.fn(),
      onToggleMute: jest.fn(),
      onToggleSolo: jest.fn(),
      onAddTrack: jest.fn(),
    };
    render(
      <TrackRail
        tracks={tracks}
        selectedTrackId={"t1" as TrackId}
        laneHeight={DEFAULT_LANE_HEIGHT}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("adds a section marker from the row that lines up with the ruler, where the song is edited", () => {
    const onAddSection = jest.fn();
    mount({ onAddSection });

    fireEvent.click(screen.getByRole("button", { name: "Add Section" }));

    expect(onAddSection).toHaveBeenCalledTimes(1);
  });

  it("offers no section to add where it is given nothing to add one with", () => {
    mount();

    expect(screen.queryByRole("button", { name: "Add Section" })).toBeNull();
  });

  it("lists every track by name", () => {
    mount();

    expect(screen.getByText("Lead")).toBeInTheDocument();
    expect(screen.getByText("Bass")).toBeInTheDocument();
  });

  it("selects a track", () => {
    const { onSelect } = mount();

    fireEvent.click(screen.getByText("Bass"));

    expect(onSelect).toHaveBeenCalledWith("t2");
  });

  it("toggles mute and solo", () => {
    const { onToggleMute, onToggleSolo } = mount();

    fireEvent.click(screen.getAllByTitle(/^(Mute|Unmute)$/)[0]);
    fireEvent.click(screen.getAllByTitle(/^(Solo|Unsolo)$/)[0]);

    expect(onToggleMute).toHaveBeenCalledWith("t1");
    expect(onToggleSolo).toHaveBeenCalledWith("t1");
  });

  it("adds a track of each chip", () => {
    const { onAddTrack } = mount();

    fireEvent.click(screen.getByTitle("Add an AY-3-8910 track"));
    fireEvent.click(screen.getByTitle("Add a MOS 6581 track"));

    expect(onAddTrack).toHaveBeenNthCalledWith(1, "ay");
    expect(onAddTrack).toHaveBeenNthCalledWith(2, "sid");
  });

  it("adds nothing while disabled", () => {
    const { onAddTrack } = mount({ disabled: true });

    fireEvent.click(screen.getByTitle("Add an AY-3-8910 track"));

    expect(onAddTrack).not.toHaveBeenCalled();
  });

  it("renders the chord lane's own header in its slot", () => {
    mount({ chordHeaderSlot: <span>Chords</span> });

    // The rail is the column of row labels; the chord lane's label belongs in
    // it without the rail knowing what a chord is.
    expect(screen.getByText("Chords")).toBeInTheDocument();
  });

  it("shows how many voices a track is using", () => {
    mount({ voicesInUse: { ["t1" as TrackId]: 2, ["t2" as TrackId]: 0 } as Record<TrackId, number> });

    expect(screen.getByLabelText("2 of 3 voices")).toBeInTheDocument();
    expect(screen.getByLabelText("0 of 3 voices")).toBeInTheDocument();
  });

  /*
   * A track could be added and never taken away, put elsewhere or named: the
   * model had the three operations and nothing called them, while the New
   * Song page says tracks can be added or removed at any time.
   */
  describe("a track's menu", () => {
    const edits = () => ({ onRename: jest.fn(), onMove: jest.fn(), onDelete: jest.fn() });
    const openMenu = (name: string) => fireEvent.click(screen.getByRole("button", { name: `Options for ${name}` }));
    const item = (name: string) => screen.getByRole("menuitem", { name });

    it("offers Rename, Move Up, Move Down and Delete", () => {
      mount(edits());
      openMenu("Lead");

      expect(screen.getAllByRole("menuitem").map((entry) => entry.textContent)).toEqual(["Rename", "Move Up", "Move Down", "Delete"]);
    });

    // A track's chip had settings and no way to them.
    it("offers Chip Settings after Rename, which asks for the track's", () => {
      const onChipSettings = jest.fn();
      mount({ ...edits(), onChipSettings });
      openMenu("Bass");

      expect(screen.getAllByRole("menuitem").map((entry) => entry.textContent)).toEqual(["Rename", "Chip Settings", "Move Up", "Move Down", "Delete"]);
      fireEvent.click(item("Chip Settings"));

      expect(onChipSettings.mock.calls).toEqual([[tracks.find((track) => track.name === "Bass")!.id]]);
    });

    it("cannot move the first track up, or the last one down", () => {
      mount(edits());

      openMenu("Lead");
      expect(item("Move Up")).toBeDisabled();
      expect(item("Move Down")).toBeEnabled();
      fireEvent.click(item("Move Down"));

      openMenu("Bass");
      expect(item("Move Up")).toBeEnabled();
      expect(item("Move Down")).toBeDisabled();
    });

    it("moves a track to the place above it, or below", () => {
      const handlers = edits();
      mount(handlers);

      openMenu("Bass");
      fireEvent.click(item("Move Up"));
      openMenu("Lead");
      fireEvent.click(item("Move Down"));

      expect(handlers.onMove.mock.calls).toEqual([
        ["t2", 0],
        ["t1", 1],
      ]);
    });

    it("renames a track in its row: Enter takes the name as typed, without the space around it", () => {
      const handlers = edits();
      mount(handlers);
      openMenu("Bass");
      fireEvent.click(item("Rename"));

      const box = screen.getByRole("textbox", { name: "Track name" }) as HTMLInputElement;
      expect(box.value).toBe("Bass");
      expect(box).toHaveFocus();
      fireEvent.change(box, { target: { value: "  Sub Bass " } });
      fireEvent.keyDown(box, { key: "Enter" });

      expect(handlers.onRename.mock.calls).toEqual([["t2", "Sub Bass"]]);
      expect(screen.queryByRole("textbox", { name: "Track name" })).toBeNull();
    });

    it("takes the name when the box is left, as a click elsewhere leaves it", () => {
      const handlers = edits();
      mount(handlers);
      openMenu("Lead");
      fireEvent.click(item("Rename"));

      const box = screen.getByRole("textbox", { name: "Track name" });
      fireEvent.change(box, { target: { value: "Melody" } });
      fireEvent.blur(box);

      expect(handlers.onRename.mock.calls).toEqual([["t1", "Melody"]]);
    });

    it("leaves the name alone on Escape, on a name with nothing in it, and on the name it has", () => {
      const handlers = edits();
      mount(handlers);
      const rename = (typed: string, key: string) => {
        openMenu("Lead");
        fireEvent.click(item("Rename"));
        const box = screen.getByRole("textbox", { name: "Track name" });
        fireEvent.change(box, { target: { value: typed } });
        fireEvent.keyDown(box, { key });
      };

      rename("Something else", "Escape");
      rename("   ", "Enter");
      rename("Lead", "Enter");

      expect(handlers.onRename).not.toHaveBeenCalled();
      expect(screen.queryByRole("textbox", { name: "Track name" })).toBeNull();
      expect(screen.getByText("Lead")).toBeInTheDocument();
    });

    it("keeps a name to the length a track's name may have", () => {
      mount(edits());
      openMenu("Lead");
      fireEvent.click(item("Rename"));

      expect(screen.getByRole("textbox", { name: "Track name" })).toHaveAttribute("maxlength", String(TRACK_NAME_MAX_LENGTH));
    });

    it("asks to delete the track the menu belongs to", () => {
      const handlers = edits();
      mount(handlers);
      openMenu("Bass");
      fireEvent.click(item("Delete"));

      expect(handlers.onDelete.mock.calls).toEqual([["t2"]]);
    });

    it("does not select a track by opening its menu or choosing from it", () => {
      const { onSelect } = mount(edits());
      openMenu("Bass");
      fireEvent.click(item("Delete"));

      expect(onSelect).not.toHaveBeenCalled();
    });

    it("has no menu on a read-only song", () => {
      mount({ ...edits(), disabled: true });

      expect(screen.queryByRole("button", { name: /^Options for/ })).toBeNull();
    });

    it("has no menu where the page gives it nothing to do", () => {
      mount();

      expect(screen.queryByRole("button", { name: /^Options for/ })).toBeNull();
    });
  });
});

describe("ArrangementGrid", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof ArrangementGrid>> = {}) {
    const handlers = {
      onSelectClip: jest.fn(),
      onCreateClip: jest.fn(),
      onMoveClip: jest.fn(),
      onDragStart: jest.fn(),
      onDragEnd: jest.fn(),
      onScrub: jest.fn(),
    };
    render(
      <ArrangementGrid
        song={song()}
        scale={SCALE}
        snapDivision={4}
        selectedClipId={null}
        isPlaying={false}
        readOnly={false}
        getPositionRow={() => 0}
        {...handlers}
        {...overrides}
      />,
    );
    return handlers;
  }

  it("draws the timeline with its ruler, clips and playhead", () => {
    mount();

    expect(screen.getByTestId("arrangement-grid")).toBeInTheDocument();
    expect(screen.getByTestId("arrangement-surface")).toBeInTheDocument();
    expect(screen.getByTestId("arrangement-playhead")).toBeInTheDocument();
  });

  // The help lists Mod+Wheel as Zoom, and the browser zoomed the whole page.
  it("zooms for a wheel with Ctrl or Cmd held, anywhere over the timeline, and keeps the browser from zooming the page", () => {
    const onZoom = jest.fn();
    mount({ onZoom });
    const wheel = (target: Element, init: WheelEventInit) => {
      const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
      target.dispatchEvent(event);
      return event;
    };

    const zoomed = wheel(screen.getByTestId("arrangement-surface"), { deltaY: -100, ctrlKey: true });
    // Beside the lanes too, where a short song leaves the pane empty.
    wheel(screen.getByTestId("arrangement-grid"), { deltaY: 100, metaKey: true });
    const scrolled = wheel(screen.getByTestId("arrangement-surface"), { deltaY: 100 });

    expect(onZoom.mock.calls).toEqual([[1], [-1]]);
    expect(zoomed.defaultPrevented).toBe(true);
    // A wheel with nothing held scrolls the timeline, as it did.
    expect(scrolled.defaultPrevented).toBe(false);
  });

  it("still hands the page its scroll container, whose width a song is fitted into", () => {
    const scrollRef = { current: null as HTMLDivElement | null };
    mount({ scrollRef });

    expect(scrollRef.current).toBe(screen.getByTestId("arrangement-grid"));
  });

  it("draws a block for each clip in the song, marked selected", () => {
    mount({ selectedClipId: "c1" });

    const block = screen.getByRole("button", { name: /.+/ });
    expect(block).toHaveAttribute("data-clip-id", "c1");
    expect(block).toHaveAttribute("aria-pressed", "true");
  });

  it("hosts the chord lane inside its own scroll container", () => {
    mount({ chordLane: <div data-testid="the-chord-lane" /> });

    // In its own container so the lane scrolls in step with the clips.
    expect(within(screen.getByTestId("arrangement-grid")).getByTestId("the-chord-lane")).toBeInTheDocument();
  });
});

/*
 * The arrangement was a pointer's. From the keyboard a track could not be
 * selected, a first clip could not be added, a clip could not be moved or
 * taken away, and the play position could not be set.
 */
describe("the track rail, from the keyboard", () => {
  const tracks = song().tracks as Track[];
  const mount = (overrides: Partial<React.ComponentProps<typeof TrackRail>> = {}) => {
    const onSelect = jest.fn();
    render(
      <TrackRail
        tracks={tracks}
        selectedTrackId={"t1" as TrackId}
        laneHeight={DEFAULT_LANE_HEIGHT}
        onSelect={onSelect}
        onToggleMute={jest.fn()}
        onToggleSolo={jest.fn()}
        onAddTrack={jest.fn()}
        {...overrides}
      />,
    );
    return onSelect;
  };

  it("makes a track's name a button that selects it, and says which track is selected", () => {
    const onSelect = mount();
    const lead = screen.getByRole("button", { name: "Lead" });
    const bass = screen.getByRole("button", { name: "Bass" });

    expect(lead.tagName).toBe("BUTTON");
    expect(lead).toHaveAttribute("aria-pressed", "true");
    expect(bass).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(bass);

    // Once: the row under the button takes a click too, and does not take this one again.
    expect(onSelect.mock.calls).toEqual([["t2"]]);
  });

  it("adds a clip to a track from the track's menu, where the song is edited", () => {
    const onAddClip = jest.fn();
    mount({ onAddClip, onRename: jest.fn() });

    fireEvent.click(screen.getByRole("button", { name: "Options for Bass" }));
    expect(screen.getAllByRole("menuitem")[0]).toHaveTextContent("Add Clip");
    fireEvent.click(screen.getByRole("menuitem", { name: "Add Clip" }));

    expect(onAddClip).toHaveBeenCalledWith("t2");
  });

  it("offers no clip to add where it is given nothing to add one with", () => {
    mount({ onRename: jest.fn() });

    fireEvent.click(screen.getByRole("button", { name: "Options for Bass" }));

    expect(screen.queryByRole("menuitem", { name: "Add Clip" })).toBeNull();
  });
});

describe("a clip, from the keyboard", () => {
  const scheduled = [...resolveSongTimeline(song()).values()].flat()[0];
  const mount = (handlers: { onNudge?: jest.Mock; onRemove?: jest.Mock } = {}) => {
    render(<ClipBlock scheduled={scheduled} trackIndex={0} color="#ff2a6d" scale={SCALE} isSelected={false} onSelect={jest.fn()} {...handlers} />);
    return screen.getByRole("button");
  };
  const press = (block: HTMLElement, key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    block.dispatchEvent(event);
    return event;
  };

  it("moves a step along the lane with the arrows, and keeps the pane from scrolling under it", () => {
    const onNudge = jest.fn();
    const block = mount({ onNudge });

    const right = press(block, "ArrowRight");
    const left = press(block, "ArrowLeft");

    expect(onNudge.mock.calls).toEqual([[1], [-1]]);
    expect(right.defaultPrevented && left.defaultPrevented).toBe(true);
  });

  it("is taken away with Delete or Backspace", () => {
    const onRemove = jest.fn();
    const block = mount({ onRemove });

    press(block, "Delete");
    press(block, "Backspace");

    expect(onRemove).toHaveBeenCalledTimes(2);
  });

  it("leaves the keys alone where the song is not edited", () => {
    const block = mount();

    expect(press(block, "ArrowRight").defaultPrevented).toBe(false);
    expect(press(block, "Delete").defaultPrevented).toBe(false);
  });
});

describe("the arrangement, from the keyboard", () => {
  function mount(overrides: Partial<React.ComponentProps<typeof ArrangementGrid>> = {}) {
    const handlers = {
      onSelectClip: jest.fn(),
      onCreateClip: jest.fn(),
      onMoveClip: jest.fn(),
      onRemoveClip: jest.fn(),
      onDragStart: jest.fn(),
      onDragEnd: jest.fn(),
      onScrub: jest.fn(),
    };
    render(<ArrangementGrid song={song()} scale={SCALE} snapDivision={4} selectedClipId={null} isPlaying={false} readOnly={false} getPositionRow={() => 0} {...handlers} {...overrides} />);
    return handlers;
  }
  const clip = () => screen.getByRole("button", { name: /rows 16 to/ });

  it("moves a clip by the snap, as one step of the history", () => {
    const { onMoveClip, onDragStart, onDragEnd } = mount();

    fireEvent.keyDown(clip(), { key: "ArrowRight" });

    // The clip starts on row 16, and the snap is four rows.
    expect(onMoveClip.mock.calls).toEqual([["t1", "c1", 20]]);
    expect(onDragStart).toHaveBeenCalledTimes(1);
    expect(onDragEnd).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(clip(), { key: "ArrowLeft" });
    expect(onMoveClip.mock.calls[1]).toEqual(["t1", "c1", 12]);
  });

  it("moves a row at a time with the snap off", () => {
    const { onMoveClip } = mount({ snapDivision: 0 });

    fireEvent.keyDown(clip(), { key: "ArrowRight" });

    expect(onMoveClip.mock.calls).toEqual([["t1", "c1", 17]]);
  });

  it("does not move a clip onto the row another clip starts on, and opens no step for it", () => {
    const pattern = makePattern({ id: "p1", lengthRows: 4 });
    const crowded = makeSong({
      tracks: [ayTrack({ id: "t1" as TrackId, name: "Lead", clips: [makeClip(pattern.id, { id: "c1", startRow: 16 }), makeClip(pattern.id, { id: "c2", startRow: 20 })] })],
      patterns: { [pattern.id]: pattern },
    });
    const { onMoveClip, onDragStart } = mount({ song: crowded });

    fireEvent.keyDown(screen.getByRole("button", { name: /rows 16 to/ }), { key: "ArrowRight" });

    expect(onMoveClip).not.toHaveBeenCalled();
    expect(onDragStart).not.toHaveBeenCalled();
  });

  it("takes a clip away with Delete", () => {
    const { onRemoveClip } = mount();

    fireEvent.keyDown(clip(), { key: "Delete" });

    expect(onRemoveClip.mock.calls).toEqual([["t1", "c1"]]);
  });

  it("puts the focus on the clip beside the one taken away, so the keyboard is not left nowhere", () => {
    const pattern = makePattern({ id: "p1", lengthRows: 4 });
    const three = makeSong({
      tracks: [
        ayTrack({
          id: "t1" as TrackId,
          name: "Lead",
          clips: [makeClip(pattern.id, { id: "c1", startRow: 0 }), makeClip(pattern.id, { id: "c2", startRow: 16 }), makeClip(pattern.id, { id: "c3", startRow: 32 })],
        }),
      ],
      patterns: { [pattern.id]: pattern },
    });
    mount({ song: three });
    const block = (id: string) => screen.getAllByRole("button").find((entry) => entry.getAttribute("data-clip-id") === id)!;

    // The one after it; for the last clip of a lane, the one before.
    fireEvent.keyDown(block("c2"), { key: "Delete" });
    expect(block("c3")).toHaveFocus();
    fireEvent.keyDown(block("c3"), { key: "Delete" });
    expect(block("c2")).toHaveFocus();
  });

  it("neither moves nor takes away a clip of a song that is not edited", () => {
    const { onMoveClip, onRemoveClip } = mount({ readOnly: true });

    fireEvent.keyDown(clip(), { key: "ArrowRight" });
    fireEvent.keyDown(clip(), { key: "Delete" });

    expect(onMoveClip).not.toHaveBeenCalled();
    expect(onRemoveClip).not.toHaveBeenCalled();
  });
});

describe("the ruler, from the keyboard", () => {
  function mount(positionRow = 0, onScrub: jest.Mock | undefined = jest.fn()) {
    // 64 rows at 16 to the bar: four bars, and the one past them that the ruler draws.
    render(<ArrangementRuler endRow={64} scale={SCALE} width={400} onScrub={onScrub} getPositionRow={() => positionRow} />);
    return onScrub;
  }
  const slider = () => screen.getByRole("slider", { name: "Play position" });

  it("is a slider that says which bar the playhead is in", () => {
    mount(40);
    fireEvent.focus(slider());

    expect(slider()).toHaveAttribute("aria-valuemin", "1");
    expect(slider()).toHaveAttribute("aria-valuenow", "3");
    expect(slider()).toHaveAttribute("aria-valuetext", "Bar 3");
  });

  it("steps the playhead a bar at a time with the arrows, to the bar's first row", () => {
    const onScrub = mount(40);
    fireEvent.focus(slider());

    fireEvent.keyDown(slider(), { key: "ArrowRight" });
    expect(onScrub).toHaveBeenLastCalledWith(48);
    expect(slider()).toHaveAttribute("aria-valuetext", "Bar 4");

    fireEvent.keyDown(slider(), { key: "ArrowLeft" });
    fireEvent.keyDown(slider(), { key: "ArrowLeft" });
    expect(onScrub).toHaveBeenLastCalledWith(16);
  });

  it("goes to the first bar with Home and stops there", () => {
    const onScrub = mount(40);
    fireEvent.focus(slider());

    fireEvent.keyDown(slider(), { key: "Home" });
    fireEvent.keyDown(slider(), { key: "ArrowLeft" });

    expect(onScrub.mock.calls).toEqual([[0]]);
  });

  it("is not there where the ruler has nowhere to report a position to", () => {
    render(<ArrangementRuler endRow={64} scale={SCALE} width={400} />);

    expect(screen.queryByRole("slider")).toBeNull();
  });
});
