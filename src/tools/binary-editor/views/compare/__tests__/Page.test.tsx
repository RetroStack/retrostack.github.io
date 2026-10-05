import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Page } from "../Page";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

jest.mock("@/layout/ToolLayout", () => ({
  ToolLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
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
