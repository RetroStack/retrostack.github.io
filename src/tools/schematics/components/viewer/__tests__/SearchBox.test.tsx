import { fireEvent, screen, within } from "@testing-library/react";
import { SearchBox } from "@/tools/schematics/components/viewer/SearchBox";
import { loadMiniProject, renderInView, storeFor } from "@/tools/schematics/components/viewer/__tests__/viewerFixture";
import { SPLIT_BOARD } from "@/tools/schematics/lib/viewer/__tests__/splitBoard";
import { loadMini } from "@/tools/schematics/testing/miniProject";

async function renderSearch() {
  const loaded = await loadMiniProject();
  const store = storeFor(loaded);
  renderInView(<SearchBox loaded={loaded} />, store);
  return { loaded, store, input: screen.getByRole("combobox", { name: "Search nets, parts and pins" }) };
}

describe("SearchBox", () => {
  it("lists nets, parts and pins as they are typed", async () => {
    const { input } = await renderSearch();
    fireEvent.change(input, { target: { value: "R11 1" } });
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options[0]).toHaveTextContent("Pin");
    expect(options[0]).toHaveTextContent("R11:1");
    expect(input).toHaveAttribute("aria-expanded", "true");
  });

  // A query that found nothing closed the list and said nothing: the box sat there as if still looking.
  it("says so when nothing matches, and says nothing for an empty box", async () => {
    const { input } = await renderSearch();
    expect(screen.queryByRole("status")).toBeNull();

    fireEvent.change(input, { target: { value: "ZZZ99" } });

    expect(screen.getByRole("status")).toHaveTextContent("No net, part or pin matches “ZZZ99”");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input).toHaveAttribute("aria-expanded", "false");

    fireEvent.change(input, { target: { value: "  " } });
    expect(screen.queryByRole("status")).toBeNull();
    // And not once the box is left: it is the list's place, and goes with the list.
    fireEvent.change(input, { target: { value: "ZZZ99" } });
    fireEvent.blur(input);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("selects the chosen pin's net and shows the pin, from the keyboard", async () => {
    const { loaded, store, input } = await renderSearch();
    fireEvent.change(input, { target: { value: "R11:1" } });
    fireEvent.keyDown(input, { key: "Enter" });
    const net = loaded.netlist.nets.find((candidate) => candidate.nodes.some((node) => node.ref === "R11" && node.pin === "1"))!;
    expect(store.getState().selection.items).toEqual([expect.objectContaining({ kind: "net", side: "schematic", net: net.id })]);
    expect(store.getState().focus).toEqual(expect.objectContaining({ ref: "R11", pin: "1" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("moves through the results with the arrow keys and closes on Escape", async () => {
    const { store, input } = await renderSearch();
    fireEvent.change(input, { target: { value: "R" } });
    const options = () => within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options()[0]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(options()[options().length - 1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(store.getState().selection.items).toEqual([]);
  });

  it("selects a part picked with the mouse", async () => {
    const { store, input } = await renderSearch();
    fireEvent.change(input, { target: { value: "R11" } });
    const part = within(screen.getByRole("listbox")).getAllByRole("option").find((option) => option.textContent?.startsWith("Part"))!;
    fireEvent.mouseDown(part);
    expect(store.getState().selection.items).toEqual([expect.objectContaining({ kind: "device", ref: "R11" })]);
  });

  /*
   * The box found what the schematic has. A board net the board splits off, and a part
   * only the board has, could be selected by a link and not found here.
   */
  describe("on a board that differs from its schematic", () => {
    async function renderSplit() {
      const loaded = await loadMini({ "mini.kicad_pcb": SPLIT_BOARD });
      const store = storeFor(loaded);
      renderInView(<SearchBox loaded={loaded} />, store);
      return { loaded, store, input: screen.getByRole("combobox", { name: "Search nets, parts and pins" }) };
    }

    it("lists a board net as the board's, and selects it on the board's side", async () => {
      const { loaded, store, input } = await renderSplit();
      fireEvent.change(input, { target: { value: "D6" } });
      const [option] = within(screen.getByRole("listbox")).getAllByRole("option");
      expect(option).toHaveTextContent("PCB");
      expect(option).toHaveTextContent("/D6");
      fireEvent.keyDown(input, { key: "Enter" });

      const net = loaded.board!.nets.findIndex((candidate) => candidate.name === "/D6");
      expect(store.getState().selection.items).toEqual([expect.objectContaining({ kind: "net", side: "board", net })]);
    });

    it("tells the schematic's /D0 from the board's, and selects the one chosen", async () => {
      const { loaded, store, input } = await renderSplit();
      fireEvent.change(input, { target: { value: "/D0" } });
      const options = within(screen.getByRole("listbox")).getAllByRole("option");
      expect(options.slice(0, 2).map((option) => option.textContent?.slice(0, 3))).toEqual(["Net", "PCB"]);
      fireEvent.mouseDown(options[1]!);

      expect(store.getState().selection.items).toEqual([expect.objectContaining({ kind: "net", side: "board", net: loaded.board!.nets.findIndex((candidate) => candidate.name === "/D0") })]);
    });

    it("lists a part only the board has, says so, and selects it", async () => {
      const { store, input } = await renderSplit();
      fireEvent.change(input, { target: { value: "H1" } });
      const [option] = within(screen.getByRole("listbox")).getAllByRole("option");
      expect(option).toHaveTextContent("Part");
      expect(option).toHaveTextContent("board only");
      fireEvent.mouseDown(option!);

      expect(store.getState().selection.items).toEqual([expect.objectContaining({ kind: "device", ref: "H1", side: "board" })]);
    });
  });
});
