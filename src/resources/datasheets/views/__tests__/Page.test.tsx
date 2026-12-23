/**
 * The Datasheets page's list: how many parts it says there are, how many it
 * shows, and how the rest are reached.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import type { CorpusIndex, CorpusIndexRow } from "@/resources/datasheets/lib/load";
import { Page } from "../Page";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));
jest.mock("next/navigation", () => {
  const none = new URLSearchParams();
  return { useSearchParams: () => none, useRouter: () => ({ push: jest.fn() }) };
});

const index: { current: CorpusIndex } = { current: { databooks: [], parts: [] } };
jest.mock("@/resources/datasheets/lib/load", () => {
  const actual = jest.requireActual<typeof import("@/resources/datasheets/lib/load")>("@/resources/datasheets/lib/load");
  return { ...actual, loadIndex: () => Promise.resolve(index.current) };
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

/*
 * The list stops at 200 parts, and what it stopped at was given as the count:
 * with nothing typed the page read "200 of 2533 parts", as if 200 matched,
 * and the other 2,333 could be reached only by searching for them by name.
 */
describe("a list longer than the page shows at once", () => {
  it("says how many parts there are, and how many of them are shown", async () => {
    await open(450);

    expect(screen.getByText("450 parts · 1 databooks")).toBeInTheDocument();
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
    expect(screen.getByText("600 of 900 parts · 1 databooks")).toBeInTheDocument();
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

    expect(screen.getByText("12 parts · 1 databooks")).toBeInTheDocument();
    expect(cards()).toHaveLength(12);
    expect(screen.queryByText(/^Showing/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });
});
