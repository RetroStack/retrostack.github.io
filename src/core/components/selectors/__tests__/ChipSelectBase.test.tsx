/**
 * Tests for ChipSelectBase component
 */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ChipSelectBase,
  type ChipInfoBase,
  type ChipRenderProps,
} from "../ChipSelectBase";

// Mock chip data
interface TestChip extends ChipInfoBase {
  id: string;
  manufacturer: string;
  partNumber: string;
  type: string;
}

const mockChips: TestChip[] = [
  { id: "chip1", manufacturer: "Intel", partNumber: "27256", type: "EPROM" },
  { id: "chip2", manufacturer: "Intel", partNumber: "27512", type: "EPROM" },
  { id: "chip3", manufacturer: "AMD", partNumber: "AM27C256", type: "EPROM" },
  { id: "chip4", manufacturer: "Atmel", partNumber: "AT28C256", type: "EEPROM" },
];

const mockRenderProps: ChipRenderProps<TestChip> = {
  getLabel: (chip) => chip.partNumber,
  getTooltip: (chip) => `${chip.manufacturer} - ${chip.type}`,
  isSelected: (chip, value) =>
    value === `${chip.manufacturer} ${chip.partNumber}`,
  getValue: (chip) => `${chip.manufacturer} ${chip.partNumber}`,
};

const mockMatchesSearch = (chip: TestChip, query: string): boolean =>
  chip.partNumber.toLowerCase().includes(query) ||
  chip.manufacturer.toLowerCase().includes(query) ||
  chip.type.toLowerCase().includes(query);

describe("ChipSelectBase", () => {
  const defaultProps = {
    value: "",
    onChange: jest.fn(),
    chips: mockChips,
    renderProps: mockRenderProps,
    matchesSearch: mockMatchesSearch,
    placeholder: "Select a chip...",
    searchPlaceholder: "Search chips...",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders input with placeholder", () => {
      render(<ChipSelectBase {...defaultProps} />);

      const input = screen.getByPlaceholderText("Select a chip...");
      expect(input).toBeInTheDocument();
    });

    // The picker's button was named "...", and nothing said whether its list was open.
    it("names its picker button for what it picks, and says when the list is open", () => {
      render(<ChipSelectBase {...defaultProps} />);
      const picker = screen.getByRole("button", { name: "Select ROM chip" });
      expect(picker).toHaveTextContent("...");
      expect(picker).toHaveAttribute("aria-expanded", "false");

      fireEvent.click(picker);

      expect(screen.getByRole("button", { name: "Select ROM chip" })).toHaveAttribute("aria-expanded", "true");
    });

    // The form's "ROM Chip" label pointed at an id nothing had.
    it("gives its box the id it is asked to, for a label to name it by", () => {
      render(
        <>
          <label htmlFor="edit-chip">ROM Chip</label>
          <ChipSelectBase {...defaultProps} inputId="edit-chip" />
        </>,
      );

      expect(screen.getByLabelText("ROM Chip")).toBe(screen.getByPlaceholderText("Select a chip..."));
    });

    it("renders picker button", () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      expect(button).toBeInTheDocument();
    });

    it("displays current value in input", () => {
      render(<ChipSelectBase {...defaultProps} value="Intel 27256" />);

      const input = screen.getByDisplayValue("Intel 27256");
      expect(input).toBeInTheDocument();
    });

    it("dropdown is closed by default", () => {
      render(<ChipSelectBase {...defaultProps} />);

      expect(screen.queryByPlaceholderText("Search chips...")).not.toBeInTheDocument();
    });
  });

  describe("dropdown interaction", () => {
    it("opens dropdown when picker button is clicked", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      expect(screen.getByPlaceholderText("Search chips...")).toBeInTheDocument();
    });

    it("shows chips grouped by manufacturer", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      // Check for manufacturer group labels
      expect(screen.getByText("AMD")).toBeInTheDocument();
      expect(screen.getByText("Atmel")).toBeInTheDocument();
      expect(screen.getByText("Intel")).toBeInTheDocument();
    });

    it("shows chip part numbers", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      // Check for chip part numbers
      expect(screen.getByText("27256")).toBeInTheDocument();
      expect(screen.getByText("27512")).toBeInTheDocument();
      expect(screen.getByText("AM27C256")).toBeInTheDocument();
      expect(screen.getByText("AT28C256")).toBeInTheDocument();
    });
  });

  describe("selection", () => {
    it("calls onChange when chip is selected", async () => {
      const onChange = jest.fn();
      render(<ChipSelectBase {...defaultProps} onChange={onChange} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const chipButton = screen.getByText("27256");
      await userEvent.click(chipButton);

      expect(onChange).toHaveBeenCalledWith("Intel 27256");
    });

    it("closes dropdown after selection", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const chipButton = screen.getByText("27256");
      await userEvent.click(chipButton);

      expect(screen.queryByPlaceholderText("Search chips...")).not.toBeInTheDocument();
    });

    it("shows clear button when value is set", async () => {
      render(<ChipSelectBase {...defaultProps} value="Intel 27256" />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      expect(screen.getByText("Clear selection")).toBeInTheDocument();
    });

    it("clears value when clear button is clicked", async () => {
      const onChange = jest.fn();
      render(<ChipSelectBase {...defaultProps} value="Intel 27256" onChange={onChange} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const clearButton = screen.getByText("Clear selection");
      await userEvent.click(clearButton);

      expect(onChange).toHaveBeenCalledWith("");
    });
  });

  describe("search filtering", () => {
    it("filters chips by search query", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const searchInput = screen.getByPlaceholderText("Search chips...");
      await userEvent.type(searchInput, "AMD");

      // AMD chip should be visible
      expect(screen.getByText("AM27C256")).toBeInTheDocument();
      // Intel chips should be hidden
      expect(screen.queryByText("27256")).not.toBeInTheDocument();
    });

    it("filters by manufacturer name", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const searchInput = screen.getByPlaceholderText("Search chips...");
      await userEvent.type(searchInput, "intel");

      // Intel chips should be visible
      expect(screen.getByText("27256")).toBeInTheDocument();
      expect(screen.getByText("27512")).toBeInTheDocument();
      // AMD and Atmel chips should be hidden
      expect(screen.queryByText("AM27C256")).not.toBeInTheDocument();
    });

    it("shows no results message when no matches", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const searchInput = screen.getByPlaceholderText("Search chips...");
      await userEvent.type(searchInput, "nonexistent");

      expect(screen.getByText("No chips found")).toBeInTheDocument();
    });

    it("clears search when dropdown is reopened", async () => {
      render(<ChipSelectBase {...defaultProps} />);

      // Open and search
      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      const searchInput = screen.getByPlaceholderText("Search chips...");
      await userEvent.type(searchInput, "AMD");

      // Select a chip to close
      const chipButton = screen.getByText("AM27C256");
      await userEvent.click(chipButton);

      // Reopen
      await userEvent.click(button);

      // Search should be cleared, all chips visible
      expect(screen.getByText("27256")).toBeInTheDocument();
      expect(screen.getByText("AM27C256")).toBeInTheDocument();
    });
  });

  describe("matching section", () => {
    it("shows matching section when matchingProps is provided", async () => {
      const matchingProps = {
        sectionTitle: "Matching chips",
        isMatching: (chip: TestChip) => chip.manufacturer === "Intel",
      };

      render(
        <ChipSelectBase {...defaultProps} matchingProps={matchingProps} />
      );

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      expect(screen.getByText("Matching chips")).toBeInTheDocument();
    });

    it("does not show matching section when no chips match", async () => {
      const matchingProps = {
        sectionTitle: "Matching chips",
        isMatching: () => false,
      };

      render(
        <ChipSelectBase {...defaultProps} matchingProps={matchingProps} />
      );

      const button = screen.getByTitle("Select ROM chip");
      await userEvent.click(button);

      expect(screen.queryByText("Matching chips")).not.toBeInTheDocument();
    });
  });

  describe("text input", () => {
    it("allows typing custom values", async () => {
      const onChange = jest.fn();
      render(<ChipSelectBase {...defaultProps} onChange={onChange} />);

      const input = screen.getByPlaceholderText("Select a chip...");
      await userEvent.type(input, "Custom Chip");

      // onChange called for each character
      expect(onChange).toHaveBeenCalled();
    });
  });

  describe("disabled state", () => {
    it("disables input when disabled prop is true", () => {
      render(<ChipSelectBase {...defaultProps} disabled />);

      const input = screen.getByPlaceholderText("Select a chip...");
      expect(input).toBeDisabled();
    });

    it("disables picker button when disabled prop is true", () => {
      render(<ChipSelectBase {...defaultProps} disabled />);

      const button = screen.getByTitle("Select ROM chip");
      expect(button).toBeDisabled();
    });
  });
});
