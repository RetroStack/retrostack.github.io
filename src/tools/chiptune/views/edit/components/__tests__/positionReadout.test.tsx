/**
 * The bar:beat:row readout, in the transport and in the status bar.
 *
 * The status bar wrote the position of row zero, once: it read bar 1
 * wherever the playhead was.
 */
import { render, screen } from "@testing-library/react";
import { act } from "react";
import type { SongTempo } from "@/tools/chiptune/lib/types";
import { PositionReadout } from "../PositionReadout";

const TEMPO: SongTempo = { bpm: 120, rowsPerBeat: 4, beatsPerBar: 4, swing: 0 };

/** The frames asked for, run by hand: one call is one frame of the browser's. */
function frames() {
  const queue: FrameRequestCallback[] = [];
  jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => queue.push(callback));
  jest.spyOn(window, "cancelAnimationFrame").mockImplementation((handle) => {
    queue[handle - 1] = () => {};
  });
  return {
    next: () =>
      act(() => {
        // Each frame asks for the next, which waits in the queue for the next call.
        queue.splice(0).forEach((callback) => callback(0));
      }),
    pending: () => queue.length,
  };
}

afterEach(() => jest.restoreAllMocks());

describe("PositionReadout", () => {
  it("shows where the playhead is, read from a function", () => {
    render(<PositionReadout tempo={TEMPO} getPositionRow={() => 16} isPlaying={false} />);

    // Sixteen rows to the bar: the first row of bar 2.
    expect(screen.getByLabelText("Playback position")).toHaveTextContent("002:1:00");
  });

  it("follows the playhead frame by frame while the song plays, without a render", () => {
    const frame = frames();
    let row = 0;
    render(<PositionReadout tempo={TEMPO} getPositionRow={() => row} isPlaying />);
    const readout = screen.getByLabelText("Playback position");
    expect(readout).toHaveTextContent("001:1:00");

    row = 16;
    frame.next();
    expect(readout).toHaveTextContent("002:1:00");

    row = 21;
    frame.next();
    expect(readout).toHaveTextContent("002:2:01");
  });

  it("asks for no frames while the song is stopped", () => {
    const frame = frames();
    render(<PositionReadout tempo={TEMPO} getPositionRow={() => 0} isPlaying={false} />);

    expect(frame.pending()).toBe(0);
  });

  it("can be named for where it stands, so two on a page are told apart", () => {
    render(<PositionReadout tempo={TEMPO} getPositionRow={() => 4} isPlaying={false} label="Song position" />);

    expect(screen.getByLabelText("Song position")).toHaveTextContent("001:2:00");
  });
});
