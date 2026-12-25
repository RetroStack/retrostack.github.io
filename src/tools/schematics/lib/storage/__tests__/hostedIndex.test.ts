/** @jest-environment node */
import { cachedIndexLoader } from "@/tools/schematics/lib/storage/hostedIndex";

const INDEX = { formatVersion: 1, kind: "index", projects: [] };

/** A fetch that answers from a list of responses, recording the URLs asked for. */
function fakeFetch(...responses: (() => Response)[]) {
  const urls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    urls.push(String(input));
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    return next();
  }) as typeof fetch;
  return { fetchImpl, urls };
}

describe("the hosted index loader", () => {
  it("fetches the index once and shares it", async () => {
    const { fetchImpl, urls } = fakeFetch(() => Response.json(INDEX));
    const load = cachedIndexLoader(fetchImpl);
    const [first, second] = await Promise.all([load(), load()]);
    expect(first).toEqual(INDEX);
    expect(second).toBe(first);
    expect(await load()).toBe(first);
    expect(urls).toEqual(["/data/schematics/index.json"]);
  });

  it("tries again after a failure instead of failing for good", async () => {
    const { fetchImpl, urls } = fakeFetch(
      () => new Response("", { status: 503 }),
      () => Response.json(INDEX),
    );
    const load = cachedIndexLoader(fetchImpl);
    // The cause alone: the page's notice says what could not be listed, and said it twice over.
    await expect(load()).rejects.toThrow(/^HTTP 503$/);
    await expect(load()).resolves.toEqual(INDEX);
    expect(urls).toHaveLength(2);
  });

  it("refuses a file that is not an index of this format", async () => {
    const { fetchImpl } = fakeFetch(() => Response.json({ ...INDEX, formatVersion: 99 }));
    await expect(cachedIndexLoader(fetchImpl)()).rejects.toThrow("Unsupported bundle format 99; this viewer reads version 1. Reload the page.");
  });
});
