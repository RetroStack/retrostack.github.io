import { render, screen, fireEvent } from "@testing-library/react";
import { LibraryGrid } from "../LibraryGrid";
import type { SerializedBinaryDocument } from "@/tools/binary-editor/lib/types";

jest.mock("../LibraryCard", () => ({
  LibraryCard: ({ document }: { document: SerializedBinaryDocument }) => <div>card:{document.metadata.name}</div>,
  LibraryCardCompact: ({ document }: { document: SerializedBinaryDocument }) => (
    <div>compact:{document.metadata.name}</div>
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
    expect(screen.getByText("card:Alpha")).toBeInTheDocument();
    expect(screen.getByText("card:Beta")).toBeInTheDocument();

    rerender(<LibraryGrid documents={DOCS} viewMode="list" />);
    expect(screen.getByText("compact:Alpha")).toBeInTheDocument();
    expect(screen.queryByText("card:Alpha")).not.toBeInTheDocument();
  });

  it("shows the shared error state with a working retry", () => {
    const onRetry = jest.fn();
    render(<LibraryGrid documents={DOCS} error="Database unavailable" onRetry={onRetry} />);

    expect(screen.getByText("Database unavailable")).toBeInTheDocument();
    expect(screen.queryByText("card:Alpha")).not.toBeInTheDocument();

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
    expect(screen.queryByText("card:Alpha")).not.toBeInTheDocument();
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(0);
  });
});
