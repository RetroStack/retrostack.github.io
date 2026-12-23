/** @jest-environment jsdom */

/**
 * A gesture on a control, as the page's history hears it: opened once when a
 * pointer or key goes down, closed once when it comes up, wherever that is.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { BatchedSlider, EditGestureProvider } from "../editGesture";
import { MacroEditor } from "../MacroEditor";
import { macro } from "@/tools/chiptune/lib/audio/instruments/macro";
import { installPointerEvents, stubRect } from "./pointerEvents";

beforeAll(installPointerEvents);

function gesture() {
  return { start: jest.fn(), end: jest.fn() };
}

describe("BatchedSlider", () => {
  function fader(heard = gesture(), onChange = jest.fn()) {
    const view = render(
      <EditGestureProvider value={heard}>
        <BatchedSlider label="Volume" value={50} onChange={onChange} />
      </EditGestureProvider>,
    );
    return { heard, onChange, slider: screen.getByLabelText("Volume"), ...view };
  }

  it("is one gesture from the press to the release, however far it travels", () => {
    const { heard, onChange, slider } = fader();

    fireEvent.pointerDown(slider);
    for (const value of [49, 40, 30, 20]) fireEvent.change(slider, { target: { value: String(value) } });
    expect(heard.start).toHaveBeenCalledTimes(1);
    expect(heard.end).not.toHaveBeenCalled();

    // Released off the slider: the window hears it.
    fireEvent.pointerUp(window);

    expect(heard.end).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it("ends when the system takes the pointer away, and hears nothing after that", () => {
    const { heard, slider } = fader();

    fireEvent.pointerDown(slider);
    fireEvent.pointerCancel(window);
    fireEvent.pointerUp(window);

    expect(heard.end).toHaveBeenCalledTimes(1);
  });

  it("is one gesture for a key held down", () => {
    const { heard, slider } = fader();

    for (let repeat = 0; repeat < 5; repeat++) fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(heard.start).toHaveBeenCalledTimes(1);

    fireEvent.keyUp(slider, { key: "ArrowRight" });
    expect(heard.end).toHaveBeenCalledTimes(1);
  });

  it("ends when focus leaves it, and when it goes away mid-gesture", () => {
    const first = fader();
    fireEvent.keyDown(first.slider, { key: "ArrowRight" });
    fireEvent.blur(first.slider);
    expect(first.heard.end).toHaveBeenCalledTimes(1);
    first.unmount();

    const second = fader();
    fireEvent.pointerDown(second.slider);
    second.unmount();
    expect(second.heard.end).toHaveBeenCalledTimes(1);
  });

  it("is an ordinary slider where nothing listens for gestures", () => {
    const onChange = jest.fn();
    render(<BatchedSlider label="Volume" value={50} onChange={onChange} />);
    const slider = screen.getByLabelText("Volume");

    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "60" } });
    fireEvent.pointerUp(window);

    expect(onChange).toHaveBeenCalledWith(60);
  });
});

describe("MacroEditor", () => {
  it("is one gesture for a stroke across its steps", () => {
    const heard = gesture();
    const onChange = jest.fn();
    render(
      <EditGestureProvider value={heard}>
        <MacroEditor macro={macro([8, 8, 8, 8])} onChange={onChange} min={0} max={15} label="Volume per tick" accentColor="#00f5ff" />
      </EditGestureProvider>,
    );
    const surface = screen.getByRole("group", { name: "Volume per tick macro" });
    stubRect(surface, 0, 0, 200, 80);

    fireEvent.pointerDown(surface, { pointerId: 1, clientX: 5, clientY: 10 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 25, clientY: 30 });
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 45, clientY: 50 });
    expect(heard.start).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls.length).toBeGreaterThan(1);

    fireEvent.pointerUp(surface, { pointerId: 1 });
    expect(heard.end).toHaveBeenCalledTimes(1);
  });

  it("opens no gesture on a macro that cannot be edited", () => {
    const heard = gesture();
    render(
      <EditGestureProvider value={heard}>
        <MacroEditor macro={macro([8])} onChange={jest.fn()} min={0} max={15} label="Volume per tick" accentColor="#00f5ff" readOnly />
      </EditGestureProvider>,
    );

    fireEvent.pointerDown(screen.getByRole("group", { name: "Volume per tick macro" }), { pointerId: 1 });

    expect(heard.start).not.toHaveBeenCalled();
  });
});
