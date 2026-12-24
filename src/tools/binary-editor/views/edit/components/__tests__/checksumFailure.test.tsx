/*
 * File Info when the checksums cannot be calculated. The hook kept the
 * reason; the panel drew four rows of "-", which is also what it draws for a
 * document it has not hashed yet. Nothing said that anything had gone wrong.
 */
import { render, screen } from "@testing-library/react";
import { FileInfoPanel } from "../FileInfoPanel";
import { calculateAllChecksums } from "@/tools/binary-editor/lib/analysis/checksum";
import { ramp } from "@/tools/binary-editor/lib/__tests__/testUtils";
import { createEmptyDocument } from "@/tools/binary-editor/lib/types";

jest.mock("@/tools/binary-editor/lib/analysis/checksum", () => ({
  ...jest.requireActual("@/tools/binary-editor/lib/analysis/checksum"),
  calculateAllChecksums: jest.fn(),
}));

const document = () => ({ ...createEmptyDocument("kernal"), data: ramp(64) });

describe("File Info when the checksums cannot be calculated", () => {
  it("says so, with the reason, where the checksums would be", async () => {
    jest.mocked(calculateAllChecksums).mockRejectedValue(new Error("This browser cannot hash here: the page is not served over HTTPS."));

    render(<FileInfoPanel document={document()} />);

    const failure = await screen.findByRole("alert");
    expect(failure).toHaveTextContent("Checksums could not be calculated: This browser cannot hash here: the page is not served over HTTPS.");
    // Not four empty rows, which is what a document not yet hashed shows.
    expect(screen.queryByText("CRC32")).toBeNull();
    expect(screen.queryByText("SHA-256")).toBeNull();
  });

  it("shows the checksums, and no failure, when they can be", async () => {
    jest.mocked(calculateAllChecksums).mockResolvedValue({ crc32: "DEADBEEF", md5: "0".repeat(32), sha1: "1".repeat(40), sha256: "2".repeat(64) });

    render(<FileInfoPanel document={document()} />);

    expect(await screen.findByText("DEADBEEF")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
