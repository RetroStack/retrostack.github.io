import { act, fireEvent, render, screen } from "@testing-library/react";
import { StorageMeter } from "../StorageMeter";
import type { VfsSpaceReport } from "@/core/vfs/lib/types";

function report(overrides: Partial<VfsSpaceReport> = {}): VfsSpaceReport {
  return {
    vfsBytes: 12_400_000,
    fileCount: 143,
    folderCount: 7,
    usage: 41_000_000,
    quota: 2_000_000_000,
    available: 1_959_000_000,
    persisted: true,
    estimateAvailable: true,
    ...overrides,
  };
}

describe("StorageMeter", () => {
  it("says it is measuring before the first report arrives", () => {
    const { container } = render(<StorageMeter report={null} />);
    expect(screen.getByText(/measuring storage/i)).toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
  });

  it("reports what the filesystem holds separately from what the browser has allowed", () => {
    // Presenting estimate() as "your files" would be wrong: it covers the whole
    // origin, including the service worker's precache.
    render(<StorageMeter report={report()} />);

    expect(screen.getByText("RetroStack files")).toBeInTheDocument();
    expect(screen.getByText(/11\.8 MB/)).toBeInTheDocument();
    expect(screen.getByText("Site storage")).toBeInTheDocument();
    expect(screen.getByText(/39\.1 MB of about 1\.9 GB/)).toBeInTheDocument();
  });

  it("counts files and folders in words that agree with the numbers", () => {
    render(<StorageMeter report={report({ fileCount: 1, folderCount: 1 })} />);
    expect(screen.getByText(/across 1 file in 1 folder/)).toBeInTheDocument();
  });

  it("omits the folder clause when there are none", () => {
    render(<StorageMeter report={report({ fileCount: 3, folderCount: 0 })} />);
    expect(screen.getByText(/across 3 files$/)).toBeInTheDocument();
  });

  it("says when the browser is persisting the data", () => {
    render(<StorageMeter report={report({ persisted: true })} />);
    expect(screen.getByText(/persisted/)).toBeInTheDocument();
  });

  it("does not claim persistence when the browser has not granted it", () => {
    render(<StorageMeter report={report({ persisted: false })} />);
    expect(screen.queryByText(/persisted/)).not.toBeInTheDocument();
  });

  describe("the bar", () => {
    it("shows how much of the origin's allowance is used", () => {
      render(<StorageMeter report={report({ usage: 500, quota: 1000 })} />);
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
    });

    it("warns as the allowance fills", () => {
      const { container } = render(<StorageMeter report={report({ usage: 800, quota: 1000 })} />);
      expect(container.querySelector(".bg-retro-amber")).toBeInTheDocument();
    });

    it("alarms when it is nearly full", () => {
      const { container } = render(<StorageMeter report={report({ usage: 950, quota: 1000 })} />);
      expect(container.querySelector(".bg-retro-pink")).toBeInTheDocument();
    });

    it("stays calm well below the limit", () => {
      const { container } = render(<StorageMeter report={report({ usage: 100, quota: 1000 })} />);
      expect(container.querySelector(".bg-retro-cyan")).toBeInTheDocument();
    });

    it("never renders a zero-width sliver for a tiny fraction", () => {
      const { container } = render(<StorageMeter report={report({ usage: 1, quota: 1_000_000 })} />);
      const fill = container.querySelector(".bg-retro-cyan") as HTMLElement;
      expect(fill.style.width).toBe("1%");
    });

    it("cannot exceed full, whatever the browser reports", () => {
      render(<StorageMeter report={report({ usage: 2000, quota: 1000 })} />);
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    });
  });

  describe("when the browser reports no estimate", () => {
    const noEstimate = report({
      usage: null,
      quota: null,
      available: null,
      persisted: false,
      estimateAvailable: false,
    });

    it("still reports the exact figure, which is always available", () => {
      render(<StorageMeter report={noEstimate} />);
      expect(screen.getByText(/11\.8 MB/)).toBeInTheDocument();
    });

    it("says so rather than inventing a ceiling", () => {
      render(<StorageMeter report={noEstimate} />);
      expect(screen.getByText(/does not report a storage limit/i)).toBeInTheDocument();
    });

    it("draws no bar, since a bar with no ceiling would mislead either way", () => {
      render(<StorageMeter report={noEstimate} />);
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    });
  });

  describe("compact", () => {
    it("fits one line for a dialog footer", () => {
      render(<StorageMeter report={report()} compact />);
      expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
      expect(screen.getByText(/across 143 files in 7 folders/)).toBeInTheDocument();
    });

    it("mentions free space when the browser reports it", () => {
      render(<StorageMeter report={report()} compact />);
      expect(screen.getByText(/1\.8 GB free/)).toBeInTheDocument();
    });

    it("omits free space when it is unknown", () => {
      render(<StorageMeter report={report({ available: null })} compact />);
      expect(screen.queryByText(/free/)).not.toBeInTheDocument();
    });
  });
});

/*
 * The site asked the browser to keep its storage on every page load, and
 * the answer went to the console. The meter said "persisted" when it was,
 * and nothing when it was not: no way to ask, and no word of what it means.
 */
describe("StorageMeter, asking for the storage to be kept", () => {
  const unprotected = () => report({ persisted: false });

  it("offers to ask where the browser has not promised, and not where it has", () => {
    const { rerender } = render(<StorageMeter report={unprotected()} />);
    expect(screen.getByRole("button", { name: "Protect from Eviction" })).toBeInTheDocument();
    expect(screen.getByText("The browser may clear this when the device runs short of room.")).toBeInTheDocument();

    rerender(<StorageMeter report={report()} />);
    expect(screen.queryByRole("button", { name: "Protect from Eviction" })).toBeNull();
  });

  it("does not offer it in a dialog's one line, nor where the browser reports nothing", () => {
    const { rerender } = render(<StorageMeter report={unprotected()} compact />);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<StorageMeter report={report({ persisted: false, estimateAvailable: false, usage: null, quota: null, available: null })} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("asks, and on a yes reads the storage again and says it is kept", async () => {
    const ask = jest.fn().mockResolvedValue("granted");
    const onProtected = jest.fn();
    render(<StorageMeter report={unprotected()} requestPersistence={ask} onProtected={onProtected} />);

    fireEvent.click(screen.getByRole("button", { name: "Protect from Eviction" }));

    expect(await screen.findByRole("status")).toHaveTextContent("The browser will keep this site's storage.");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(onProtected).toHaveBeenCalledTimes(1);
  });

  it("says a no as the browser's, with what makes a yes likelier, and leaves the button to ask again", async () => {
    const ask = jest.fn().mockResolvedValue("refused");
    const onProtected = jest.fn();
    render(<StorageMeter report={unprotected()} requestPersistence={ask} onProtected={onProtected} />);

    fireEvent.click(screen.getByRole("button", { name: "Protect from Eviction" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "The browser did not agree. It may once the site is installed or bookmarked, or has been used more.",
    );
    expect(onProtected).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Protect from Eviction" })).toBeEnabled();
  });

  it("says so where the browser cannot be asked", async () => {
    render(<StorageMeter report={unprotected()} requestPersistence={jest.fn().mockResolvedValue("unsupported")} />);

    fireEvent.click(screen.getByRole("button", { name: "Protect from Eviction" }));

    expect(await screen.findByRole("status")).toHaveTextContent("This browser cannot be asked to keep a site's storage.");
  });

  it("cannot be asked twice at once", async () => {
    let answer!: (value: "granted") => void;
    const ask = jest.fn(() => new Promise<"granted">((resolve) => (answer = resolve)));
    render(<StorageMeter report={unprotected()} requestPersistence={ask} />);

    fireEvent.click(screen.getByRole("button", { name: "Protect from Eviction" }));
    expect(screen.getByRole("button", { name: "Asking..." })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Asking..." }));
    expect(ask).toHaveBeenCalledTimes(1);

    await act(async () => answer("granted"));
  });
});
