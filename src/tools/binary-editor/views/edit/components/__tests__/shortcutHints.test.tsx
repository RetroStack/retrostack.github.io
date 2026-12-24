/*
 * The shortcut hints the editor shows outside its toolbar. The toolbar's come
 * from the keys the tool binds, so a Mac reads "Cmd+S" there; the bookmarks
 * panel, the status bar and the tips had "Ctrl" typed into them, beside it.
 */
import { render, screen } from "@testing-library/react";
import { BookmarksPanel } from "../BookmarksPanel";
import { StatusLeft, StatusRight } from "../EditorSlots";
import { TipsOverlay } from "@/tools/binary-editor/components/help/TipsOverlay";
import { DEFAULT_DISPLAY_SETTINGS, type Bookmark } from "@/tools/binary-editor/lib/types";

/** The page's `shortcutHint`, as it answers on a Mac. */
const MAC_KEYS: Record<string, string> = {
  toggleBookmark: "Cmd+B",
  nextBookmark: "Cmd+Option+B",
  prevBookmark: "Cmd+Shift+B",
  undo: "Cmd+Z",
  redo: "Cmd+Y",
  pasteInsert: "Cmd+Shift+V",
};
const macHint = (id: string) => MAC_KEYS[id] ?? "";

const BOOKMARKS: Bookmark[] = [
  { id: "a", offset: 4, name: "Reset vector", createdAt: 1 },
  { id: "b", offset: 32, name: "Font", createdAt: 2 },
];

function panel(bookmarks: Bookmark[], shortcutHint?: (id: string) => string) {
  return render(
    <BookmarksPanel
      bookmarks={bookmarks}
      cursorOffset={8}
      dataLength={64}
      displaySettings={DEFAULT_DISPLAY_SETTINGS}
      sortBy="offset"
      onSortChange={() => {}}
      onAddBookmark={() => {}}
      onUpdateBookmark={() => {}}
      onRemoveBookmark={() => {}}
      onClearBookmarks={() => {}}
      onNavigate={() => {}}
      shortcutHint={shortcutHint}
    />,
  );
}

function setPlatform(platform: string | undefined) {
  if (platform === undefined) Reflect.deleteProperty(window.navigator, "platform");
  else Object.defineProperty(window.navigator, "platform", { value: platform, configurable: true });
}

afterEach(() => setPlatform(undefined));

describe("the bookmarks panel's hints", () => {
  it("names the key the page gives it for adding a bookmark", () => {
    panel([], macHint);
    expect(screen.getByText("Press Cmd+B to add one")).toBeInTheDocument();
  });

  it("names the keys for the previous and the next bookmark", () => {
    panel(BOOKMARKS, macHint);
    expect(screen.getByTitle("Previous bookmark (Cmd+Shift+B)")).toBeInTheDocument();
    expect(screen.getByTitle("Next bookmark (Cmd+Option+B)")).toBeInTheDocument();
  });

  it("promises no key when it is given none", () => {
    const { container } = panel([]);
    expect(container).toHaveTextContent("No bookmarks");
    expect(container).not.toHaveTextContent("to add one");

    panel(BOOKMARKS);
    expect(screen.getByTitle("Previous bookmark")).toBeInTheDocument();
    expect(screen.getByTitle("Next bookmark")).toBeInTheDocument();
  });
});

describe("the status bar's hints", () => {
  it("names the undo and redo keys the page gives it", () => {
    render(<StatusLeft cursorOffset={0} selection={null} displaySettings={DEFAULT_DISPLAY_SETTINGS} fileSize={64} undoCount={2} redoCount={1} shortcutHint={macHint} />);
    expect(screen.getByTitle("2 undos available (Cmd+Z)")).toBeInTheDocument();
    expect(screen.getByTitle("1 redo available (Cmd+Y)")).toBeInTheDocument();
  });

  it("names the Paste & Insert key on the overwrite chip", () => {
    render(<StatusRight fileSize={64} isDirty={false} shortcutHint={macHint} />);
    expect(screen.getByText("OVR")).toHaveAttribute("title", "Typing and Paste replace bytes in place. Paste & Insert (Cmd+Shift+V) adds them instead.");
  });

  it("names no key when it is given none", () => {
    render(<StatusLeft cursorOffset={0} selection={null} displaySettings={DEFAULT_DISPLAY_SETTINGS} fileSize={64} undoCount={1} redoCount={0} />);
    expect(screen.getByTitle("1 undo available")).toBeInTheDocument();
    render(<StatusRight fileSize={64} isDirty={false} />);
    expect(screen.getByText("OVR")).toHaveAttribute("title", "Typing and Paste replace bytes in place. Paste & Insert adds them instead.");
  });
});

describe("the tips", () => {
  const tips = () =>
    render(
      <TipsOverlay isOpen onClose={() => {}} autoShowEnabled={false} onAutoShowChange={() => {}} expandedCategories={["navigation", "selection"]} onToggleCategory={() => {}} />,
    );

  it("name Command on a Mac, in the text and on the key", () => {
    setPlatform("MacIntel");
    tips();

    expect(screen.getByText(/Press Cmd\+G to open the Go To dialog/)).toBeInTheDocument();
    expect(screen.getByText("Cmd+G")).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Ctrl+");
    // Each said its Mac key in an aside of its own, which would now say it twice.
    expect(document.body).not.toHaveTextContent("on a Mac");
    expect(document.body).not.toHaveTextContent("on Mac");
  });

  it("name Ctrl everywhere else", () => {
    tips();

    expect(screen.getByText(/Press Ctrl\+G to open the Go To dialog/)).toBeInTheDocument();
    expect(screen.getByText(/Press Ctrl\+A to select the entire file/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("Cmd");
  });
});
