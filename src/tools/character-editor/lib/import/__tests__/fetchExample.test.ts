/**
 * A sample ROM that the server does not give.
 *
 * The reason was the response's status text, which HTTP/2 does not send: the
 * message ended after its colon.
 */
import { EXAMPLE_FILES, fetchExample } from "@/tools/character-editor/lib/import/importFiles";

describe("fetching an example file", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("says which status the server answered with", async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: false, status: 404, statusText: "" })) as unknown as typeof fetch;

    await expect(fetchExample(EXAMPLE_FILES[0])).rejects.toThrow("Could not load the example file (HTTP 404).");
  });

  it("gives the file's bytes when the server has it", async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    globalThis.fetch = jest.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => bytes })) as unknown as typeof fetch;

    await expect(fetchExample(EXAMPLE_FILES[0])).resolves.toBe(bytes);
  });
});
