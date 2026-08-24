/**
 * ToolbarSeparator and ToolbarLabel Component Tests
 */
import { render, screen } from "@testing-library/react";
import { ToolbarSeparator, ToolbarLabel } from "../ToolbarSeparator";

describe("ToolbarSeparator", () => {
  it("renders with role separator", () => {
    render(<ToolbarSeparator />);
    expect(screen.getByRole("separator")).toBeInTheDocument();
  });

  describe("vertical orientation (default)", () => {
    it("renders horizontal line classes by default", () => {
      render(<ToolbarSeparator />);
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("w-full");
      expect(separator).toHaveClass("h-px");
      expect(separator).toHaveClass("my-1");
    });

    it("renders horizontal line classes when orientation is vertical", () => {
      render(<ToolbarSeparator orientation="vertical" />);
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("w-full");
      expect(separator).toHaveClass("h-px");
      expect(separator).toHaveClass("my-1");
    });

    it("applies background color class", () => {
      render(<ToolbarSeparator orientation="vertical" />);
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("bg-retro-grid/30");
    });
  });

  describe("horizontal orientation", () => {
    it("renders vertical line classes", () => {
      render(<ToolbarSeparator orientation="horizontal" />);
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("h-8");
      expect(separator).toHaveClass("w-px");
      expect(separator).toHaveClass("mx-2");
    });

    it("applies background color class", () => {
      render(<ToolbarSeparator orientation="horizontal" />);
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("bg-retro-grid/30");
    });
  });

  describe("custom className", () => {
    it("accepts and applies custom className", () => {
      render(<ToolbarSeparator className="custom-separator-class" />);
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("custom-separator-class");
    });

    it("merges custom className with orientation classes", () => {
      render(
        <ToolbarSeparator orientation="horizontal" className="extra-class" />
      );
      const separator = screen.getByRole("separator");
      expect(separator).toHaveClass("h-8");
      expect(separator).toHaveClass("w-px");
      expect(separator).toHaveClass("extra-class");
    });

    it("handles empty className prop", () => {
      render(<ToolbarSeparator className="" />);
      const separator = screen.getByRole("separator");
      expect(separator).toBeInTheDocument();
      expect(separator).toHaveClass("w-full");
    });
  });
});

describe("ToolbarLabel", () => {
  it("renders children text", () => {
    render(<ToolbarLabel>Section Title</ToolbarLabel>);
    expect(screen.getByText("Section Title")).toBeInTheDocument();
  });

  it("renders React node children", () => {
    render(
      <ToolbarLabel>
        <span data-testid="nested-content">Nested Content</span>
      </ToolbarLabel>
    );
    expect(screen.getByTestId("nested-content")).toBeInTheDocument();
  });

  describe("default styling", () => {
    it("applies text size class", () => {
      render(<ToolbarLabel>Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("text-[10px]");
    });

    it("applies text color class", () => {
      render(<ToolbarLabel>Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("text-gray-400");
    });

    it("applies uppercase class", () => {
      render(<ToolbarLabel>Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("uppercase");
    });

    it("applies tracking class", () => {
      render(<ToolbarLabel>Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("tracking-wider");
    });

    it("applies text alignment class", () => {
      render(<ToolbarLabel>Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("text-center");
    });

    it("applies margin bottom class", () => {
      render(<ToolbarLabel>Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("mb-1");
    });
  });

  describe("custom className", () => {
    it("accepts and applies custom className", () => {
      render(<ToolbarLabel className="custom-label-class">Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("custom-label-class");
    });

    it("merges custom className with default styles", () => {
      render(<ToolbarLabel className="extra-styling">Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toHaveClass("text-[10px]");
      expect(label).toHaveClass("uppercase");
      expect(label).toHaveClass("extra-styling");
    });

    it("handles empty className prop", () => {
      render(<ToolbarLabel className="">Label</ToolbarLabel>);
      const label = screen.getByText("Label");
      expect(label).toBeInTheDocument();
      expect(label).toHaveClass("text-[10px]");
    });
  });
});
