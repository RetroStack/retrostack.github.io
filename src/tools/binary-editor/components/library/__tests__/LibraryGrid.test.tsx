import { render, screen, fireEvent } from "@testing-library/react";
import { LibraryGrid } from "../LibraryGrid";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

/** Which of a card's actions it was given, so a test can see what a row offers. */
const offered = (props: Record<string, unknown>) =>
  ["onSelect", "onDelete", "onTogglePinned"].filter((name) => typeof props[name] === "function").join(",") || "none";

jest.mock("../LibraryCard", () => ({
  LibraryCard: ({ document, ...rest }: { document: SerializedBinaryDocument }) => (
    <div>
      card:{document.metadata.name} [{offered(rest)}]
    </div>
  ),
  LibraryCardCompact: ({ document, ...rest }: { document: SerializedBinaryDocument }) => (
    <div>
      compact:{document.metadata.name} [{offered(rest)}]
    </div>
  ),
  LibraryCardEmpty: () => <div>empty-card</div>,
}));

function makeDocument(id: string, name: string): SerializedBinaryDocument {
  return {
    metadata: {
      id,
      name,
      fileName: `${name}.bin`,
      fileSize: 0,
      createdAt: 0,
      updatedAt: 0,
      origin: "created",
    },
    binaryData: "",
    regions: [],
    bookmarks: [],
  };
}

const DOCS = [makeDocument("a", "Alpha"), makeDocument("b", "Beta")];

describe("LibraryGrid", () => {
  it("renders full cards in grid mode and compact cards in list mode", () => {
    const { rerender } = render(<LibraryGrid documents={DOCS} viewMode="grid" />);
    expect(screen.getByText(/^card:Alpha/)).toBeInTheDocument();
    expect(screen.getByText(/^card:Beta/)).toBeInTheDocument();

    rerender(<LibraryGrid documents={DOCS} viewMode="list" />);
    expect(screen.getByText(/^compact:Alpha/)).toBeInTheDocument();
    expect(screen.queryByText(/^card:Alpha/)).not.toBeInTheDocument();
  });

  it("shows the shared error state with a working retry", () => {
    const onRetry = jest.fn();
    render(<LibraryGrid documents={DOCS} error="Database unavailable" onRetry={onRetry} />);

    expect(screen.getByText("Database unavailable")).toBeInTheDocument();
    expect(screen.queryByText(/^card:Alpha/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders the empty card only when showEmptyCard is set", () => {
    const { container, rerender } = render(<LibraryGrid documents={[]} showEmptyCard={false} />);
    expect(container).toBeEmptyDOMElement();

    rerender(<LibraryGrid documents={[]} showEmptyCard />);
    expect(screen.getByText("empty-card")).toBeInTheDocument();
  });

  it("shows loading skeletons instead of cards while loading", () => {
    const { container } = render(<LibraryGrid documents={DOCS} loading />);
    expect(screen.queryByText(/^card:Alpha/)).not.toBeInTheDocument();
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });

  describe("a character set listed as a ROM", () => {
    // It is the character set seen through this tool: there is nothing of its
    // own in the binary store to pin or delete. List view offered both -
    // Delete said "deleted" and removed nothing, and Pin failed.
    const rom: SerializedBinaryDocument = {
      ...makeDocument("char-cs-1", "PET font"),
      metadata: { ...makeDocument("char-cs-1", "PET font").metadata, origin: "character-editor", linkedCharacterSetId: "cs-1" },
    };
    const actions = { onSelect: jest.fn(), onDelete: jest.fn(), onTogglePin: jest.fn() };

    it("offers no Delete, Pin or selection in list view, and all three for a document", () => {
      render(<LibraryGrid documents={[rom, DOCS[0]!]} viewMode="list" {...actions} />);

      expect(screen.getByText(/^compact:PET font/)).toHaveTextContent("[none]");
      expect(screen.getByText(/^compact:Alpha/)).toHaveTextContent("[onSelect,onDelete,onTogglePinned]");
    });

    it("cannot be selected in grid view either, so Delete Selected never counts it", () => {
      render(<LibraryGrid documents={[rom, DOCS[0]!]} viewMode="grid" {...actions} />);

      expect(screen.getByText(/^card:PET font/)).not.toHaveTextContent("onSelect");
      expect(screen.getByText(/^card:Alpha/)).toHaveTextContent("onSelect");
    });
  });
});
