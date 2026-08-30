/**
 * Downloading a file is where an encoding mistake becomes silent corruption -
 * a ROM written as text is mangled by UTF-8 with no error to say so - so each
 * encoding is pinned here by what actually comes back out.
 */

import { mimeTypeFor, payloadToBlob } from "../blob";
import type { VfsPayload } from "../types";

async function bytesOf(blob: Blob): Promise<number[]> {
  return [...new Uint8Array(await blob.arrayBuffer())];
}

describe("payloadToBlob", () => {
  it("writes bytes through untouched", async () => {
    const payload: VfsPayload = { encoding: "bytes", data: new Uint8Array([0, 255, 128, 1]) };

    const blob = payloadToBlob(payload);

    expect(await bytesOf(blob)).toEqual([0, 255, 128, 1]);
    expect(blob.type).toBe("application/octet-stream");
  });

  it("writes only the file's own bytes, not the buffer they sit in", async () => {
    // A stored payload can be a view onto a larger buffer. Handing that
    // buffer to Blob would write out everything around the file as well.
    const buffer = new Uint8Array([9, 9, 1, 2, 3, 9, 9]);
    const view = buffer.subarray(2, 5);

    const blob = payloadToBlob({ encoding: "bytes", data: view });

    expect(await bytesOf(blob)).toEqual([1, 2, 3]);
  });

  it("writes text as text, so an editor opens it readably", async () => {
    const blob = payloadToBlob({ encoding: "text", data: "ORG $C000" });

    expect(await blob.text()).toBe("ORG $C000");
    expect(blob.type).toBe("text/plain;charset=utf-8");
  });

  it("keeps non-ASCII text intact", async () => {
    const blob = payloadToBlob({ encoding: "text", data: "; naïve ± check" });

    expect(await blob.text()).toBe("; naïve ± check");
  });

  it("writes JSON indented, because a downloaded file gets read by people", async () => {
    const blob = payloadToBlob({ encoding: "json", data: { bpm: 120, name: "intro" } });

    const text = await blob.text();
    expect(JSON.parse(text)).toEqual({ bpm: 120, name: "intro" });
    expect(text).toContain("\n  ");
    expect(blob.type).toBe("application/json;charset=utf-8");
  });
});

describe("mimeTypeFor", () => {
  it("names each encoding", () => {
    expect(mimeTypeFor({ encoding: "bytes", data: new Uint8Array() })).toBe(
      "application/octet-stream",
    );
    expect(mimeTypeFor({ encoding: "text", data: "" })).toBe("text/plain;charset=utf-8");
    expect(mimeTypeFor({ encoding: "json", data: {} })).toBe("application/json;charset=utf-8");
  });
});
