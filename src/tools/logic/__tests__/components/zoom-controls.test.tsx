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
