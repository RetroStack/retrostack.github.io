/**
 * The Datasheets page's list: how many parts it says there are, how many it
 * shows, and how the rest are reached.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { CorpusFootprint, CorpusIndex, CorpusIndexRow, CorpusPart } from "@/resources/datasheets/lib/load";
import { DATABOOK_COUNT } from "@/resources/datasheets/lib/load";
import { Page } from "../Page";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
const searchParams = { current: new URLSearchParams() };
const push = jest.fn();
jest.mock("next/navigation", () => ({ useSearchParams: () => searchParams.current, useRouter: () => ({ push }) }));

/** What each fetch gives when it is next made: a value, or the failure it ends in. */
const index: { current: CorpusIndex | Error } = { current: { databooks: [], parts: [] } };
const shard: { current: Record<string, CorpusPart> | Error | Promise<Record<string, CorpusPart>> } = { current: {} };
const settle = <T,>(value: T | Error | Promise<T>): Promise<T> => (value instanceof Error ? Promise.reject(value) : Promise.resolve(value));
jest.mock("@/resources/datasheets/lib/load", () => {
  const actual = jest.requireActual<typeof import("@/resources/datasheets/lib/load")>("@/resources/datasheets/lib/load");
  return { ...actual, loadIndex: () => settle(index.current), loadShard: () => settle(shard.current) };
});

beforeEach(() => {
  searchParams.current = new URLSearchParams();
  shard.current = {};
  push.mockClear();
});

/** `count` parts: P0001 upwards, every third one a memory and the rest logic. */
function corpus(count: number): CorpusIndex {
  const parts: CorpusIndexRow[] = Array.from({ length: count }, (_, at) => ({
    key: `P${String(at + 1).padStart(4, "0")}`,
    part: `P${String(at + 1).padStart(4, "0")}`,
    category: at % 3 === 0 ? "eprom" : "gate",
    categoryClass: at % 3 === 0 ? "memory" : "logic",
    description: at % 3 === 0 ? "A memory" : "A gate",
    pins: [14],
    vendors: ["ACME"],
    tier: "single",
    shard: "p0",
  }));
  return { databooks: [{ id: "b1", title: "Acme Databook", publisher: "Acme", devices: count }], parts };
}

const cards = () => screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.includes("?part="));

async function open(count: number) {
  index.current = corpus(count);
  render(<Page />);
  await screen.findByText(/databook/);
}

// "Loading" was a paragraph: it came and went without a word to a screen reader.
describe("while the index loads", () => {
  it("says so as a status, which goes when the index is there", async () => {
    index.current = corpus(3);
    render(<Page />);

    expect(screen.getByText("Loading the corpus index…")).toHaveAttribute("role", "status");
    await screen.findByText(/databook/);
    expect(screen.queryByText("Loading the corpus index…")).toBeNull();
  });
});

/*
 * The list stops at 200 parts, and what it stopped at was given as the count:
 * with nothing typed the page read "200 of 2533 parts", as if 200 matched,
 * and the other 2,333 could be reached only by searching for them by name.
 */
describe("a list longer than the page shows at once", () => {
  it("says how many parts there are, and how many of them are shown", async () => {
    await open(450);

    expect(screen.getByText("450 parts · 1 databook")).toBeInTheDocument();
    expect(cards()).toHaveLength(200);
    expect(screen.getByText("Showing 200 of 450.")).toBeInTheDocument();
  });

  it("shows more when asked, to the last part", async () => {
    await open(450);

    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(cards()).toHaveLength(400);
    expect(screen.getByText("Showing 400 of 450.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(cards()).toHaveLength(450);
    expect(screen.getByRole("link", { name: /P0450/ })).toBeInTheDocument();
    // All of them are there: nothing more to show, and nothing to say about it.
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
    expect(screen.queryByText(/^Showing/)).toBeNull();
  });

  it("counts the parts a search matches, not the ones it shows", async () => {
    await open(900);

    fireEvent.change(screen.getByLabelText("Search the datasheet corpus"), { target: { value: "gate" } });

    // Two in three are gates: 600, of which 200 are shown.
    expect(screen.getByText("600 of 900 parts · 1 databook")).toBeInTheDocument();
    expect(screen.getByText("Showing 200 of 600.")).toBeInTheDocument();
  });

  it("starts a new search from the top, however far the last one was taken", async () => {
    await open(900);
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(cards()).toHaveLength(400);

    fireEvent.change(screen.getByLabelText("Search the datasheet corpus"), { target: { value: "gate" } });

    expect(cards()).toHaveLength(200);
  });

  it("says nothing about showing when everything fits", async () => {
    await open(12);

    expect(screen.getByText("12 parts · 1 databook")).toBeInTheDocument();
    expect(cards()).toHaveLength(12);
    expect(screen.queryByText(/^Showing/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });
});

/** One part as its file holds it: two vendors' sheets, which differ on pin 2. */
function partFile(key: string): Record<string, CorpusPart> {
  const sheet = (vendor: string, names: string[]): CorpusFootprint => ({
    packageId: "dip",
    pinCount: names.length,
    names,
    rawNames: names,
    activeLow: names.map(() => null),
    fpHash: vendor,
    fpText: names.join(" "),
    minConfidence: 1,
    part: key,
    vendor,
    databook: "b1",
  });
  return {
    [key]: {
      key,
      displayPart: key,
      canonDescription: "A gate",
      category: "gate",
      categoryClass: "logic",
      partNumbers: [],
      footprints: [sheet("ACME", ["A", "B", "Y", "GND"]), sheet("APEX", ["A", "C", "Y", "GND"])],
      tier: "contested",
      equivalents: [],
    },
  };
}

function openPart(key: string) {
  searchParams.current = new URLSearchParams(`part=${key}`);
  return render(<Page />);
}

/*
 * A part opens from its key in the address, and its details come in a file of
 * their own. While that file was on its way the list of all parts stayed up;
 * a key the corpus does not have left the list there with no word; a file
 * that failed to load was reported as the whole index failing, and stayed
 * reported whatever was opened next.
 */
describe("opening one part", () => {
  it("words a memory's size and the way to the catalog in the site's spelling", async () => {
    // A part the component catalog has a page for, with a memory's organization.
    const listed = corpus(1);
    index.current = { ...listed, parts: [{ ...listed.parts[0]!, key: "2716", part: "2716" }] };
    shard.current = { "2716": { ...partFile("2716")["2716"]!, memDepth: 2048, memWidthBits: 8 } };
    openPart("2716");

    expect(await screen.findByRole("link", { name: "Open in the component catalog →" })).toBeInTheDocument();
    expect(screen.getByText(/^Organization/)).toHaveTextContent("Organization 2048×8");
  });

  /*
   * The way to the catalogue was a guess: the part's key in lower case. The
   * corpus's M2716 has an entry at "2716", so the page offered no way to it;
   * its 41256 has five, one a vendor, and none at "41256".
   */
  it("leads to the catalogue entry that describes the part, whatever its address", async () => {
    const listed = corpus(1);
    index.current = { ...listed, parts: [{ ...listed.parts[0]!, key: "M2716", part: "M2716" }] };
    shard.current = partFile("M2716");
    openPart("M2716");

    expect(await screen.findByRole("link", { name: "Open in the component catalog →" })).toHaveAttribute("href", "/resources/components/2716");
  });

  it("names every entry where the catalogue has several for the part", async () => {
    const listed = corpus(1);
    index.current = { ...listed, parts: [{ ...listed.parts[0]!, key: "41256", part: "41256" }] };
    shard.current = partFile("41256");
    openPart("41256");

    const entries = within(await screen.findByRole("group", { name: "In the component catalog" })).getAllByRole("link");
    expect(entries.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["MK41256", "/resources/components/mk41256"],
      ["UPD41256", "/resources/components/upd41256"],
      ["AM41256", "/resources/components/am41256"],
      ["MCM41256", "/resources/components/mcm41256"],
      ["GM41256", "/resources/components/gm41256"],
    ]);
    expect(screen.queryByRole("link", { name: "Open in the component catalog →" })).toBeNull();
  });

  it("says it is loading, and puts the list away meanwhile", async () => {
    index.current = corpus(30);
    let arrive!: (file: Record<string, CorpusPart>) => void;
    shard.current = new Promise((resolve) => (arrive = resolve));
    openPart("P0007");

    expect(await screen.findByRole("status")).toHaveTextContent("Loading P0007…");
    expect(cards()).toHaveLength(0);
    expect(screen.queryByLabelText("Search the datasheet corpus")).toBeNull();

    await act(async () => arrive(partFile("P0007")));

    expect(screen.getByRole("heading", { name: "P0007", level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says so when the corpus has no such part, with the way back to the ones it has", async () => {
    index.current = corpus(30);
    openPart("NOPE99");

    expect(await screen.findByText('No part "NOPE99" in the corpus.')).toBeInTheDocument();
    expect(cards()).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: /Back to all parts/ }));
    expect(push).toHaveBeenCalledWith("/resources/datasheets");
  });

  it("says the same when the part's file does not hold it", async () => {
    index.current = corpus(30);
    shard.current = partFile("SOMETHING-ELSE");
    openPart("P0007");

    expect(await screen.findByText('No part "P0007" in the corpus.')).toBeInTheDocument();
  });

  it("reports a part whose file would not load as that, and loads it on Try again", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    index.current = corpus(30);
    shard.current = new Error("503 Service Unavailable");
    openPart("P0007");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This part's details could not be loaded.");
    expect(alert).not.toHaveTextContent("503");
    expect(screen.queryByText(/corpus index could not be loaded/)).toBeNull();

    shard.current = partFile("P0007");
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "P0007", level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    quiet.mockRestore();
  });

  it("forgets one part's failure when another is opened", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    index.current = corpus(30);
    shard.current = new Error("503 Service Unavailable");
    const view = openPart("P0007");
    await screen.findByRole("alert");

    shard.current = partFile("P0008");
    searchParams.current = new URLSearchParams("part=P0008");
    view.rerender(<Page />);

    expect(await screen.findByRole("heading", { name: "P0008", level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    quiet.mockRestore();
  });

  it("marks a pin the sheets name differently with more than a colour", async () => {
    index.current = corpus(30);
    shard.current = partFile("P0007");
    openPart("P0007");
    await screen.findByRole("heading", { name: "P0007", level: 2 });

    // Pin 2 is B on one sheet and C on the other; the other three agree.
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.textContent)).toEqual(["1AA", "2≠ differs: B≠ differs: C", "3YY", "4GNDGND"]);
    expect(screen.getByText(/marks a pin the sheets name differently/)).toBeInTheDocument();
  });
});

describe("when the index itself will not load", () => {
  it("says so, and loads it on Try again", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    index.current = new Error("404 Not Found");
    render(<Page />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The corpus index could not be loaded.");
    expect(alert).not.toHaveTextContent("404");

    index.current = corpus(12);
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(cards()).toHaveLength(12));
    expect(screen.queryByRole("alert")).toBeNull();
    quiet.mockRestore();
  });
});

describe("the numbers the page gives", () => {
  it("counts one part and one databook as one", async () => {
    await open(1);

    expect(screen.getByText("1 part · 1 databook")).toBeInTheDocument();
    // The databook's own line: it documents one part, not "1 parts".
    expect(screen.getByText("1 part", { exact: true })).toBeInTheDocument();
  });

  it("says in its heading how many databooks the index has, not a number of its own", () => {
    index.current = corpus(3);
    render(<Page />);

    expect(screen.getByText(new RegExp(`from ${DATABOOK_COUNT} semiconductor databooks`))).toBeInTheDocument();
  });
});
