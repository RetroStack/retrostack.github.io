/**
 * Copy as ASCII: what reaches the clipboard for bytes that are text and for
 * bytes that are not.
 */
import { copyText } from "@/core/lib/clipboard";
import { copyAsAscii } from "../clipboard";

jest.mock("@/core/lib/clipboard", () => ({
  copyText: jest.fn(async () => ({ ok: true })),
  readText: jest.fn(),
}));

describe("copyAsAscii", () => {
  it("copies a byte as its character from space to tilde, and as a dot on either side", async () => {
    await copyAsAscii(new Uint8Array([0x48, 0x69, 0x1f, 0x20, 0x7e, 0x7f, 0x00, 0xff, 0x21]));

    expect(copyText).toHaveBeenCalledWith("Hi. ~...!");
  });

  it("copies nothing but an empty text for no bytes, and answers what the clipboard answered", async () => {
    await expect(copyAsAscii(new Uint8Array(0))).resolves.toEqual({ ok: true });

    expect(copyText).toHaveBeenLastCalledWith("");
  });
});
