/**
 * The zoom control's list of levels.
 *
 * It closed on a mouse press outside it and on nothing else: Escape left it
 * open over the canvas, and so did a touch.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { ZoomControls } from "@/tools/logic/components/ZoomControls";

function mount() {
  const onZoomTo = jest.fn();
  render(<ZoomControls zoomPercentage={100} onZoomIn={jest.fn()} onZoomOut={jest.fn()} onZoomTo={onZoomTo} onFitToContent={jest.fn()} />);
  return { onZoomTo, opener: screen.getByTitle("Select zoom level") };
}

/** A level in the open list. */
const level = () => screen.queryByRole("button", { name: "200%" });

describe("the zoom levels", () => {
  it("open on the percentage and close on it again", () => {
    const { opener } = mount();
    expect(level()).toBeNull();

    fireEvent.click(opener);
    expect(level()).not.toBeNull();

    fireEvent.click(opener);
    expect(level()).toBeNull();
  });

  it("close on Escape", () => {
    const { opener } = mount();
    fireEvent.click(opener);

    fireEvent.keyDown(document.body, { key: "Escape" });

    expect(level()).toBeNull();
  });

  it("close when the page is touched outside them", () => {
    const { opener } = mount();
    fireEvent.click(opener);

    fireEvent.touchStart(document.body);

    expect(level()).toBeNull();
  });

  it("close on a mouse press outside them, and stay for one inside", () => {
    const { opener } = mount();
    fireEvent.click(opener);

    fireEvent.mouseDown(level()!);
    expect(level()).not.toBeNull();

    fireEvent.mouseDown(document.body);
    expect(level()).toBeNull();
  });

  it("zoom to the level picked, and close", () => {
    const { opener, onZoomTo } = mount();
    fireEvent.click(opener);

    fireEvent.click(level()!);

    expect(onZoomTo).toHaveBeenCalledWith(2);
    expect(level()).toBeNull();
  });
});

// The buttons were called "-" and "+", which is all that is written on them.
describe("the zoom buttons", () => {
  it("are named by what they do", () => {
    const onZoomIn = jest.fn();
    const onZoomOut = jest.fn();
    const onFitToContent = jest.fn();
    render(<ZoomControls zoomPercentage={100} onZoomIn={onZoomIn} onZoomOut={onZoomOut} onZoomTo={jest.fn()} onFitToContent={onFitToContent} />);

    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Fit to content" }));

    expect([onZoomOut, onZoomIn, onFitToContent].map((spy) => spy.mock.calls.length)).toEqual([1, 1, 1]);
    expect(screen.queryByRole("button", { name: "-" })).toBeNull();
    expect(screen.queryByRole("button", { name: "+" })).toBeNull();
  });

  it("the level's button says what it is for and the level it shows", () => {
    render(<ZoomControls zoomPercentage={150} onZoomIn={jest.fn()} onZoomOut={jest.fn()} onZoomTo={jest.fn()} onFitToContent={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Select zoom level, 150%" })).toHaveAttribute("title", "Select zoom level");
  });
});
