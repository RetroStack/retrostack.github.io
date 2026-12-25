/**
 * A static JSON file of the site's own, fetched once however many ask.
 */
import { fetchJsonOnce, forgetFetchedJson } from "../fetchJson";

const answering = (body: unknown, ok = true) =>
  jest.fn(async () => ({ ok, status: ok ? 200 : 503, statusText: ok ? "OK" : "Service Unavailable", json: async () => body })) as unknown as typeof fetch & jest.Mock;

beforeEach(() => forgetFetchedJson());

describe("fetchJsonOnce", () => {
  it("fetches a file once, and gives every caller what it held", async () => {
    const fetcher = answering({ parts: 3 });

    const [first, second] = await Promise.all([fetchJsonOnce("/data/a.json", fetcher), fetchJsonOnce("/data/a.json", fetcher)]);
    const third = await fetchJsonOnce("/data/a.json", fetcher);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith("/data/a.json");
    expect(first).toEqual({ parts: 3 });
    expect(second).toBe(first);
    expect(third).toBe(first);
  });

  it("fetches each file for itself", async () => {
    const fetcher = answering([]);

    await fetchJsonOnce("/data/a.json", fetcher);
    await fetchJsonOnce("/data/b.json", fetcher);

    expect(fetcher.mock.calls.map((call) => call[0])).toEqual(["/data/a.json", "/data/b.json"]);
  });

  it("says which file did not come, and the status it came back with", async () => {
    await expect(fetchJsonOnce("/data/gone.json", answering(null, false))).rejects.toThrow(/^Could not load \/data\/gone\.json \(HTTP 503\)$/);
  });

  // HTTP/2 has no status text, so the message was the number and a space: "404 ", of no file in particular.
  it("says so of a response that carries no status text, as every HTTP/2 response does", async () => {
    const bare = jest.fn(async () => ({ ok: false, status: 404, statusText: "", json: async () => null })) as unknown as typeof fetch;

    await expect(fetchJsonOnce("/data/corpus/parts/0a.json", bare)).rejects.toThrow(/^Could not load \/data\/corpus\/parts\/0a\.json \(HTTP 404\)$/);
  });

  it("forgets a failure, so the next caller tries again: being offline is the usual reason", async () => {
    const offline = jest.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    await expect(fetchJsonOnce("/data/a.json", offline)).rejects.toThrow("Failed to fetch");

    const back = answering({ parts: 3 });

    await expect(fetchJsonOnce("/data/a.json", back)).resolves.toEqual({ parts: 3 });
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("gives a failure to everyone who was waiting on that fetch", async () => {
    const failing = answering(null, false);

    const outcomes = await Promise.allSettled([fetchJsonOnce("/data/a.json", failing), fetchJsonOnce("/data/a.json", failing)]);

    expect(outcomes.map((outcome) => outcome.status)).toEqual(["rejected", "rejected"]);
    expect(failing).toHaveBeenCalledTimes(1);
  });
});

describe("forgetFetchedJson", () => {
  it("forgets one file, the files a test picks, or all of them", async () => {
    const fetcher = answering({});
    const all = ["/data/a.json", "/data/parts/1.json", "/data/parts/2.json"];
    const fetchAll = () => Promise.all(all.map((url) => fetchJsonOnce(url, fetcher)));
    await fetchAll();

    forgetFetchedJson("/data/a.json");
    await fetchAll();
    expect(fetcher).toHaveBeenCalledTimes(4);

    forgetFetchedJson((url) => url.startsWith("/data/parts/"));
    await fetchAll();
    expect(fetcher).toHaveBeenCalledTimes(6);

    forgetFetchedJson();
    await fetchAll();
    expect(fetcher).toHaveBeenCalledTimes(9);
  });

  it("does not let a fetch that fails late take away the one that replaced it", async () => {
    let fail!: (error: Error) => void;
    const slow = jest.fn(() => new Promise((_resolve, reject) => (fail = reject))) as unknown as typeof fetch;
    const first = fetchJsonOnce("/data/a.json", slow);

    // The test seam clears the cache while the first fetch is still out, and the file is asked for again.
    forgetFetchedJson();
    const fetcher = answering({ parts: 3 });
    await fetchJsonOnce("/data/a.json", fetcher);
    fail(new Error("too late"));
    await expect(first).rejects.toThrow("too late");

    await fetchJsonOnce("/data/a.json", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
