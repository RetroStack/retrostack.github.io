import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ANY_TYPE_VALUE, FileTypeSelect } from "../FileTypeSelect";
import { UNKNOWN_TYPE_ID } from "@/core/vfs/lib/fileTypes";

describe("FileTypeSelect", () => {
  it("shows the chosen type", () => {
    render(<FileTypeSelect value="character-rom" onChange={jest.fn()} />);
    expect(screen.getByLabelText("File type")).toHaveTextContent("Character ROM");
  });

  it("explains what the type is, because three types claim .rom", () => {
    render(<FileTypeSelect value="machine-rom" onChange={jest.fn()} />);
    expect(screen.getByText(/firmware a machine needs to boot/i)).toBeInTheDocument();
  });

  it("reports the id the node will store", async () => {
    const onChange = jest.fn();
    render(<FileTypeSelect value="character-rom" onChange={onChange} />);

    await userEvent.click(screen.getByLabelText("File type"));
    await userEvent.click(screen.getByRole("option", { name: "Song" }));

    expect(onChange).toHaveBeenCalledWith("song");
  });

  it("offers the unrecognised type, since an unclassifiable file must still save", async () => {
    const onChange = jest.fn();
    render(<FileTypeSelect value="song" onChange={onChange} />);

    await userEvent.click(screen.getByLabelText("File type"));
    await userEvent.click(screen.getByRole("option", { name: "Unrecognised" }));

    expect(onChange).toHaveBeenCalledWith(UNKNOWN_TYPE_ID);
  });

  it("describes the unrecognised type rather than leaving the line blank", () => {
    render(<FileTypeSelect value={UNKNOWN_TYPE_ID} onChange={jest.fn()} />);
    expect(screen.getByText(/no tool claiming it/i)).toBeInTheDocument();
  });

  describe("as a filter", () => {
    it("offers no any-type entry on a save dialog, where there is no such thing", async () => {
      render(<FileTypeSelect value="song" onChange={jest.fn()} />);
      await userEvent.click(screen.getByLabelText("File type"));
      expect(screen.queryByRole("option", { name: "Any type" })).not.toBeInTheDocument();
    });

    it("offers one when asked, so a filter can decline to narrow", async () => {
      render(<FileTypeSelect value={ANY_TYPE_VALUE} onChange={jest.fn()} includeAny />);
      await userEvent.click(screen.getByLabelText("File type"));
      expect(screen.getByRole("option", { name: "Any type" })).toBeInTheDocument();
    });

    it("drops the unrecognised entry when narrowing is the point", async () => {
      render(<FileTypeSelect value={ANY_TYPE_VALUE} onChange={jest.fn()} includeAny />);
      await userEvent.click(screen.getByLabelText("File type"));
      expect(screen.queryByRole("option", { name: "Unrecognised" })).not.toBeInTheDocument();
    });

    it("draws no type glyph for any-type, which has none", () => {
      const { container } = render(
        <FileTypeSelect value={ANY_TYPE_VALUE} onChange={jest.fn()} includeAny />,
      );
      // One svg for the dropdown chevron; a type icon would make two.
      expect(container.querySelectorAll("svg")).toHaveLength(1);
    });
  });

  it("narrows the offer to the types a caller can open", async () => {
    render(<FileTypeSelect value="song" onChange={jest.fn()} typeIds={["song", "assembly"]} />);

    await userEvent.click(screen.getByLabelText("File type"));

    expect(screen.getByRole("option", { name: "Assembly source" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Character ROM" })).not.toBeInTheDocument();
  });

  it("hides the description where a filter bar has no room for it", () => {
    render(<FileTypeSelect value="song" onChange={jest.fn()} hideDescription />);
    expect(screen.queryByText(/a chiptune arrangement/i)).not.toBeInTheDocument();
  });
});
