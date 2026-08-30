import { render, screen } from "@testing-library/react";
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
