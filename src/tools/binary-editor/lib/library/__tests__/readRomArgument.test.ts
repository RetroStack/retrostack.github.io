/**
 * readRomArgument's own refusal: a file larger than the editor opens.
 *
 * The agent's file reader has a limit of its own, which today is the same
 * 16 MB, so it refuses first and the editor's check is never reached with a
 * real file. The reader is stood in for here, to hold the editor's check to
 * what it says for the day the two limits differ.
 */
jest.mock("@/core/agent/lib/files", () => ({
  readFileArgument: jest.fn(),
}));

import { readFileArgument } from "@/core/agent/lib/files";
import { MAX_FILE_SIZE } from "@/tools/binary-editor/lib/storage/keys";
import { readRomArgument } from "../documentActions";

const reads = (length: number) => (readFileArgument as jest.Mock).mockResolvedValue({ bytes: new Uint8Array(length), name: "dump.bin" });

describe("readRomArgument", () => {
  it("gives a file of exactly the largest size the editor opens", async () => {
    reads(MAX_FILE_SIZE);

    const read = await readRomArgument({ base64: "" });

    expect(read.name).toBe("dump.bin");
    expect(read.bytes).toHaveLength(MAX_FILE_SIZE);
  });

  it("refuses one byte more, saying how large a file may be", async () => {
    reads(MAX_FILE_SIZE + 1);

    await expect(readRomArgument({ base64: "" })).rejects.toMatchObject({ code: "invalid-input", message: "File too large. Maximum size is 16 MB." });
  });
});
