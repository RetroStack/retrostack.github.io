/**
 * ZoomControls Component Tests
 */
import { render, screen, fireEvent } from "@testing-library/react";
import { ZoomControls } from "../ZoomControls";

describe("ZoomControls", () => {
  const defaultProps = {
    zoom: 16,
    onZoomChange: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders zoom controls", () => {
    render(<ZoomControls {...defaultProps} />);
    expect(screen.getByTestId("zoom-controls")).toBeInTheDocument();
  });

  it("displays current zoom value", () => {
    render(<ZoomControls {...defaultProps} />);
    expect(screen.getByText("16x")).toBeInTheDocument();
  });

  it("uses custom zoom unit", () => {
    render(<ZoomControls {...defaultProps} zoomUnit="%" />);
    expect(screen.getByText("16%")).toBeInTheDocument();
  });

  // For a zoom whose number means nothing by itself, such as pixels to a row.
  it("shows the zoom as its caller writes it", () => {
    render(<ZoomControls zoom={4} onZoomChange={jest.fn()} formatZoom={(zoom) => `×${zoom / 2}`} />);

    expect(screen.getByText("×2")).toBeInTheDocument();
    expect(screen.queryByText("4x")).toBeNull();
  });

  it("hides zoom value when showValue is false", () => {
    render(<ZoomControls {...defaultProps} showValue={false} />);
    expect(screen.queryByText("16x")).not.toBeInTheDocument();
  });

  it("calls onZoomChange with increased zoom on zoom in", () => {
    const onZoomChange = jest.fn();
    render(
      <ZoomControls
        {...defaultProps}
        onZoomChange={onZoomChange}
        zoom={16}
        zoomStep={4}
        maxZoom={40}
      />
    );

    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(onZoomChange).toHaveBeenCalledWith(20);
  });

  it("calls onZoomChange with decreased zoom on zoom out", () => {
    const onZoomChange = jest.fn();
    render(
      <ZoomControls
        {...defaultProps}
        onZoomChange={onZoomChange}
        zoom={16}
        zoomStep={4}
        minZoom={8}
      />
    );

    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(onZoomChange).toHaveBeenCalledWith(12);
  });

  it("disables zoom out button at minimum zoom", () => {
    render(<ZoomControls {...defaultProps} zoom={8} minZoom={8} />);
    expect(screen.getByLabelText("Zoom out")).toBeDisabled();
  });

  it("disables zoom in button at maximum zoom", () => {
    render(<ZoomControls {...defaultProps} zoom={40} maxZoom={40} />);
    expect(screen.getByLabelText("Zoom in")).toBeDisabled();
  });

  it("renders zoom to fit button when onZoomToFit is provided", () => {
    const onZoomToFit = jest.fn();
    render(<ZoomControls {...defaultProps} onZoomToFit={onZoomToFit} />);
    expect(screen.getByLabelText("Zoom to fit")).toBeInTheDocument();
  });

  it("does not render zoom to fit button when onZoomToFit is not provided", () => {
    render(<ZoomControls {...defaultProps} />);
    expect(screen.queryByLabelText("Zoom to fit")).not.toBeInTheDocument();
  });

  it("calls onZoomToFit when zoom to fit button is clicked", () => {
    const onZoomToFit = jest.fn();
    render(<ZoomControls {...defaultProps} onZoomToFit={onZoomToFit} />);

    fireEvent.click(screen.getByLabelText("Zoom to fit"));
    expect(onZoomToFit).toHaveBeenCalled();
  });

  it("clamps zoom to max when zooming in would exceed max", () => {
    const onZoomChange = jest.fn();
    render(
      <ZoomControls
        {...defaultProps}
        onZoomChange={onZoomChange}
        zoom={38}
        zoomStep={4}
        maxZoom={40}
      />
    );

    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(onZoomChange).toHaveBeenCalledWith(40);
  });

  it("clamps zoom to min when zooming out would go below min", () => {
    const onZoomChange = jest.fn();
    render(
      <ZoomControls
        {...defaultProps}
        onZoomChange={onZoomChange}
        zoom={10}
        zoomStep={4}
        minZoom={8}
      />
    );

    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(onZoomChange).toHaveBeenCalledWith(8);
  });
});
