import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Page } from "../Page";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";

let mockSearchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useSearchParams: () => mockSearchParams,
}));

// The library is asked for one document by id, and only when the address names one.
const mockGetById = jest.fn<Promise<unknown>, [string, { rethrow?: boolean }?]>(async () => null);
const mockLoadCharacterRom = jest.fn<Promise<unknown>, [string, { rethrow?: boolean }?]>(async () => null);
jest.mock("@/tools/binary-editor/hooks/useBinaryLibrary", () => ({
  useBinaryLibrary: () => ({ getById: mockGetById, loadCharacterRom: mockLoadCharacterRom }),
}));

jest.mock("@/layout/ToolLayout", () => ({
  ToolLayout: ({ children, title, toolName }: { children: React.ReactNode; title: string; toolName?: string }) => (
    <div data-testid="tool-layout" data-title={title} data-tool-name={toolName}>
      {children}
    </div>
  ),
  ToolContent: ({ children, rightSidebar }: { children: React.ReactNode; rightSidebar?: React.ReactNode }) => (
    <div>
      {children}
      {rightSidebar}
    </div>
  ),
}));

const mockToastError = jest.fn();
jest.mock("@/core/components/toast/useToast", () => ({
  useToast: () => ({
    showToast: jest.fn(),
    success: jest.fn(),
    error: mockToastError,
    info: jest.fn(),
    warning: jest.fn(),
  }),
}));

/** A File whose reported size is `size` without allocating that many bytes. */
function fileOfSize(name: string, size: number): File {
  const file = new File([new Uint8Array(4)], name);
  Object.defineProperty(file, "size", { value: size });
  if (typeof file.arrayBuffer !== "function") {
    // jsdom's File has no arrayBuffer(); read it the long way round.
    Object.defineProperty(file, "arrayBuffer", {
      value: () =>
        new Promise<ArrayBuffer>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.readAsArrayBuffer(file);
        }),
    });
  }
  return file;
}

function pickFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fireEvent.change(input);
}

/*
 * The view opened on two drop zones and nothing else: its title was for
 * screen readers only, the site header did not say which tool this was, and
 * there was no way back to the library but the browser's.
 */
describe("the compare view, as a page one arrives at", () => {
  it("names its tool in the site header, and itself on the page", () => {
    render(<Page />);

    expect(screen.getByTestId("tool-layout")).toHaveAttribute("data-tool-name", "Binary ROM Editor");
    expect(screen.getByTestId("tool-layout")).toHaveAttribute("data-title", "Compare ROMs");
    // Shown, and not said a second time to a screen reader: the layout's heading is the page's.
    expect(screen.getByText("Compare ROMs")).toHaveAttribute("aria-hidden", "true");
  });

  it("says in a line what it is for, and leads back to the library", () => {
    render(<Page />);

    expect(screen.getByText("Load two files to see where they differ, byte by byte.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/tools/binary-rom-editor");
  });
});

/*
 * The editor's Compare led to two empty drop zones: the document that was
 * open had to be found on disk again, if it was on disk at all.
 */
describe("the compare view, opened for a document", () => {
  const stored = (id: string, name: string) => ({
    id,
    name,
    metadata: { id, name, fileName: `${name}.rom`, fileSize: 4, origin: "uploaded", createdAt: 0, updatedAt: 0 },
    data: new Uint8Array([1, 2, 3, 4]),
    regions: [],
    bookmarks: [],
  });
  beforeEach(() => {
    mockToastError.mockClear();
    mockGetById.mockReset().mockResolvedValue(null);
    mockLoadCharacterRom.mockReset().mockResolvedValue(null);
  });
  afterEach(() => {
    mockSearchParams = new URLSearchParams();
  });

  it("starts with the document the address names as the original, and leads back to its editor", async () => {
    mockSearchParams = new URLSearchParams("id=doc-1");
    mockGetById.mockResolvedValue(stored("doc-1", "kernal"));
    render(<Page />);

    expect(await screen.findAllByText("kernal.rom")).not.toHaveLength(0);
    expect(mockGetById).toHaveBeenCalledWith("doc-1", { rethrow: true });
    // The other side is still to be given.
    expect(screen.getByText("Drop modified file")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Editor" })).toHaveAttribute("href", "/tools/binary-rom-editor/edit?id=doc-1");
  });

  it("opens a character ROM from its set", async () => {
    mockSearchParams = new URLSearchParams("id=char-cs-1");
    mockLoadCharacterRom.mockResolvedValue(stored("char-cs-1", "font"));
    render(<Page />);

    expect(await screen.findAllByText("font.rom")).not.toHaveLength(0);
    expect(mockLoadCharacterRom).toHaveBeenCalledWith("cs-1", { rethrow: true });
  });

  it("says so when the document is not there, and leaves both sides to be given", async () => {
    mockSearchParams = new URLSearchParams("id=ghost");
    render(<Page />);

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not open the document to compare: it is no longer in the library."));
    expect(screen.getByText("Drop original file")).toBeInTheDocument();
  });

  it("says why when the document cannot be read", async () => {
    mockSearchParams = new URLSearchParams("id=doc-1");
    mockGetById.mockRejectedValue(new Error("The database is blocked."));
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<Page />);

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith(expect.stringMatching(/open the document to compare.*The database is blocked\./)));
  });

  it("asks the library for nothing when the address names no document", () => {
    render(<Page />);

    expect(mockGetById).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Back to Library" })).toBeInTheDocument();
  });
});

describe("compare Page", () => {
  beforeEach(() => {
    mockToastError.mockClear();
  });

  it("refuses a file over the editor's size limit and says so", async () => {
    render(<Page />);
    const [originalInput] = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'));

    pickFile(originalInput, fileOfSize("huge.bin", MAX_FILE_SIZE + 1));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("File too large. Maximum size is 16 MB."));
    expect(screen.getByText("Drop original file")).toBeInTheDocument();
    expect(screen.queryByText("huge.bin")).not.toBeInTheDocument();
  });

  it("loads a file within the limit", async () => {
    render(<Page />);
    const [originalInput] = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'));

    pickFile(originalInput, fileOfSize("small.bin", 4));

    // Shown in the drop zone and again in the sidebar's file info.
    expect(await screen.findAllByText("small.bin")).not.toHaveLength(0);
    expect(mockToastError).not.toHaveBeenCalled();
  });
});
