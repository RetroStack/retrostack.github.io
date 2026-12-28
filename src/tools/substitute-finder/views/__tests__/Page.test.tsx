/**
 * The Substitution Finder's page: what a link with a part in it opens, and
 * what the page says when there is nothing to show.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { FootprintRow } from "@/tools/substitute-finder/lib/load";
import { Page } from "../Page";
import { navigation } from "@/core/lib/__tests__/moduleMocks";

jest.mock("@/layout/views/Header", () => ({ Header: () => null }));
jest.mock("@/layout/views/Footer", () => ({ Footer: () => null }));

jest.mock("next/navigation", () => jest.requireActual("@/core/lib/__tests__/moduleMocks").navigationModule("/tools/substitute-finder"));

/** What the table's fetch gives: rows, or the failure it ends in. */
const table: { current: FootprintRow[] | Error } = { current: [] };
jest.mock("@/tools/substitute-finder/lib/load", () => {
  const actual = jest.requireActual<typeof import("@/tools/substitute-finder/lib/load")>("@/tools/substitute-finder/lib/load");
  return {
    ...actual,
    loadFootprints: () => (table.current instanceof Error ? Promise.reject(table.current) : Promise.resolve(table.current)),
  };
});

const CORPUS = JSON.parse(readFileSync(path.join(process.cwd(), "public/data/corpus/footprints.json"), "utf8")) as FootprintRow[];

// By its role and the words over it: it was named "Search for the part in the socket", which nobody can see to say.
const searchBox = () => screen.getByRole("searchbox", { name: "Which part is in the board?" }) as HTMLInputElement;

function open(query = "", rows: FootprintRow[] | Error = CORPUS) {
  table.current = rows;
  navigation.searchParams = new URLSearchParams(query);
  return render(<Page />);
}

// A tool's own page is cyan, as Files and the Datasheets are; the Finder wore amber, the color of a page under a tool.
describe("the page's title", () => {
  it("is in the color of a tool's own page", () => {
    open();

    const title = within(screen.getByRole("heading", { level: 1 })).getByText("Substitution Finder");
    expect(title).toHaveClass("neon-cyan");
    expect(title).not.toHaveClass("neon-amber");
  });
});

// "Loading" was a paragraph: it came and went without a word to a screen reader.
describe("while the table loads", () => {
  it("says so as a status, which goes when the table is there", async () => {
    open();

    expect(screen.getByRole("status")).toHaveTextContent("Loading the datasheet corpus…");
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  });
});

/*
 * Every part on the Datasheets page links here as "What else fits this
 * socket", with the part in the address. Nothing here read the address: each
 * of those links opened an empty Finder.
 */
describe("opened by a link that names a part", () => {
  it("puts a part that comes in one package in the socket, and shows what fits it", async () => {
    open("part=2764");

    expect(await screen.findByText("In the socket")).toBeInTheDocument();
    expect(searchBox().value).toBe("2764");
    expect(screen.getByText("29 parts could stand in")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Drop-in/ })).toBeInTheDocument();
  });

  it("lists the packages of a part that comes in several, for the reader to say which", async () => {
    open("part=6506");

    expect(await screen.findByRole("button", { name: /6506\s*DIP-28/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /6506\s*DIP-40/ })).toBeInTheDocument();
    expect(searchBox().value).toBe("6506");
    expect(screen.queryByText("In the socket")).toBeNull();
  });

  it("takes the package from the link when the link says which", async () => {
    open("part=6506&pins=40");

    expect(await screen.findByText("In the socket")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "6506 DIP-40 pinout" })).toBeInTheDocument();
  });

  it("finds the part by the key the Datasheets page sends, whatever its case", async () => {
    open("part=ts27c64");

    expect(await screen.findByText("In the socket")).toBeInTheDocument();
    expect(searchBox().value).toBe("TS27C64");
  });

  it("says so when the corpus has no such part, and leaves the name in the box to be corrected", async () => {
    open("part=NOPE99");

    expect(await screen.findByText('No part matches "NOPE99".')).toBeInTheDocument();
    expect(searchBox().value).toBe("NOPE99");
  });

  it("leaves the reader's own choice alone afterwards", async () => {
    open("part=2764");
    await screen.findByText("In the socket");

    fireEvent.change(searchBox(), { target: { value: "6116" } });

    // Typing is a new search: the link's part is not put back.
    expect(screen.queryByText("In the socket")).toBeNull();
    expect(searchBox().value).toBe("6116");
  });

  it("opens empty when the link names nothing", async () => {
    open("");

    expect(await screen.findByLabelText("Which part is in the board?")).toBeInTheDocument();
    expect(searchBox().value).toBe("");
    expect(screen.queryByText(/No part matches/)).toBeNull();
  });
});

/*
 * A 7408 fits a 74LS00 socket pin for pin and is an AND gate. With the
 * toggle on it was listed as a "Drop-in" like any other, with nothing on its
 * card to say it does a different job - and ahead of real stand-ins such as
 * the 74S00, which the list's limit then cut off.
 */
/*
 * The table carries, for every pinout, how far the corpus's sheets agree on
 * it. The page showed none of that: 148 of its rows are pinouts the sheets
 * contradict each other on, and each was listed with its cuts like any other.
 */
describe("how far each pinout can be believed", () => {
  /** The 2764 and one part that drops into its socket, whose sheets are made to disagree. */
  const rows = (): FootprintRow[] => [
    CORPUS.find((row) => row.key === "2764")!,
    { ...CORPUS.find((row) => row.key === "TS27C64")!, tier: "split" },
  ];

  it("is said of the part in the socket, with the way to every vendor's reading of it", async () => {
    open("part=2764", rows());

    const card = (await screen.findByText("In the socket")).closest(".card-retro") as HTMLElement;
    expect(within(card).getByText("unanimous")).toBeInTheDocument();
    expect(within(card).getByText("Two or more vendors read this pinout the same way.")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Every vendor's reading of 2764" })).toHaveAttribute("href", "/resources/datasheets?part=2764");
  });

  it("warns on a substitute whose sheets disagree, and leads to them", async () => {
    open("part=2764", rows());

    const card = (await screen.findByRole("heading", { name: "TS27C64" })).closest("article") as HTMLElement;
    expect(within(card).getByText("split")).toBeInTheDocument();
    expect(within(card).getByText("The sheets disagree and none of them wins. Read the page.")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Every vendor's reading of TS27C64" })).toHaveAttribute("href", "/resources/datasheets?part=TS27C64");
  });

  it("says a tier on every card, in the corpus as it is", async () => {
    open("part=2764");
    await screen.findByText("In the socket");

    const cards = screen.getAllByRole("article");
    expect(cards.length).toBeGreaterThan(10);
    for (const card of cards) expect(within(card).getAllByText(/^(unanimous|single|contested|split)$/)).toHaveLength(1);
  });
});

describe("parts that fit but do a different job", () => {
  const cardOf = (part: string) => screen.getByRole("heading", { name: part, level: 3 }).closest("article")!;

  it("are marked as such on their cards, and the others are not", async () => {
    open("part=74LS00");
    await screen.findByText("In the socket");
    const sameJob = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

    fireEvent.click(screen.getByRole("switch", { name: "Also show parts that fit but do a different job" }));

    expect(cardOf("7408")).toHaveTextContent("Different job");
    // Every part that does the same job is still there, the last of them included.
    expect(sameJob).toContain("DN74LS00");
    for (const part of sameJob) expect([part, cardOf(part!).textContent?.includes("Different job")]).toEqual([part, false]);
  });

  it("are listed after the parts that do the same job, within each kind of fit", async () => {
    open("part=74LS00");
    await screen.findByText("In the socket");
    const sameJob = new Set(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent));
    expect(sameJob.size).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("switch", { name: "Also show parts that fit but do a different job" }));

    // The drop-ins: every one that does the same job, then the rest.
    const dropIns = screen.getByRole("heading", { name: /Drop-in/, level: 2 }).closest("section")!;
    const order = Array.from(dropIns.querySelectorAll("article")).map((card) => !card.textContent!.includes("Different job"));
    expect(order).toContain(false);
    expect(order).toEqual([...order].sort((a, b) => Number(b) - Number(a)));
    expect(order[0]).toBe(true);
  });
});

/*
 * Two lists here stop short: the matches under the search box at 25, and the
 * substitutes at 60. Neither said so. "60 parts could stand in" read as the
 * number there are, and the matches as all there were.
 */
describe("lists that stop short", () => {
  it("say how many parts fit, and how many of them are shown", async () => {
    open("part=74LS00");
    await screen.findByText("In the socket");
    // Eleven do the same job: all shown, and nothing more to say.
    expect(screen.getByText("11 parts could stand in")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Also show parts that fit but do a different job" }));

    expect(screen.getByText("106 parts could stand in · the best 60 shown")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(60);
  });

  it("say how many parts match what was typed, when more do than are listed", async () => {
    open("");
    await screen.findByLabelText("Which part is in the board?");
    await screen.findByText(/Which part is in the board/);
    await waitFor(() => expect(screen.queryByText(/Loading the datasheet corpus/)).toBeNull());

    fireEvent.change(searchBox(), { target: { value: "74LS" } });

    const matching = CORPUS.filter((row) => row.part.toUpperCase().includes("74LS") || (row.description ?? "").toUpperCase().includes("74LS")).length;
    expect(matching).toBeGreaterThan(25);
    expect(screen.getByText(`25 of ${matching} matches shown. Keep typing to narrow them down.`)).toBeInTheDocument();

    // A search that all fits says nothing of the kind.
    fireEvent.change(searchBox(), { target: { value: "2764" } });
    expect(screen.queryByText(/matches shown/)).toBeNull();
  });
});

describe("what the page says when there is nothing to show", () => {
  const row = (overrides: Partial<FootprintRow> = {}): FootprintRow => ({
    key: "LONELY1",
    part: "LONELY1",
    pins: 8,
    names: "A|B|C|GND|D|E|F|VCC",
    category: "other",
    categoryClass: "other",
    description: "A part like no other",
    tier: "single",
    vendors: "ACME",
    ...overrides,
  });

  it("says that nothing matches what was typed", async () => {
    open("", [row()]);
    await screen.findByLabelText("Which part is in the board?");
    // Wait for the table: the search has nothing to say before it.
    await screen.findByText(/Which part is in the board/);

    fireEvent.change(searchBox(), { target: { value: "zz99" } });

    expect(await screen.findByText('No part matches "zz99".')).toBeInTheDocument();
  });

  it("says nothing of the kind for a single letter, which is not searched", async () => {
    open("", [row()]);
    await screen.findByLabelText("Which part is in the board?");

    fireEvent.change(searchBox(), { target: { value: "z" } });

    expect(screen.queryByText(/No part matches/)).toBeNull();
  });

  it("suggests the toggle only while it is off", async () => {
    open("part=LONELY1", [row()]);
    await screen.findByText("In the socket");

    expect(screen.getByText("Nothing in the corpus fits this socket. Try the toggle above.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: "Also show parts that fit but do a different job" }));

    expect(screen.getByText("Nothing in the corpus fits this socket.")).toBeInTheDocument();
    expect(screen.queryByText(/Try the toggle above/)).toBeNull();
  });

  it("says the table could not be loaded in its own words, not the server's", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    open("", new Error("404 Not Found"));

    expect(await screen.findByText("The footprint table could not be loaded. Try again, or reload the page.")).toBeInTheDocument();
    expect(screen.queryByText(/404/)).toBeNull();
    // The cause is kept where a developer looks for it.
    expect(quiet).toHaveBeenCalledWith(expect.stringContaining("footprint table"), expect.any(Error));
    quiet.mockRestore();
  });

  it("loads the table on Try again, where the only way was to reload the page", async () => {
    const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
    open("part=2764", new Error("Failed to fetch"));
    const alert = await screen.findByRole("alert");

    // Back online: the same page, and the part its link named.
    table.current = CORPUS;
    fireEvent.click(within(alert).getByRole("button", { name: "Try Again" }));

    expect(await screen.findByText("In the socket")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    quiet.mockRestore();
  });
});
