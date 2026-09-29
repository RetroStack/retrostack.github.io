/** @jest-environment node */
import { parseBoard } from "@/tools/schematics/lib/kicad/board/parseBoard";
import type { NetNode, SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import { buildCrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";

const BOARD_NETS = ["", "/A", "/B", "/C", "/D"];

function board(footprints: { ref: string; pads?: [string, number][]; attr?: string }[]) {
  const nets = BOARD_NETS.map((name, i) => `(net ${i} "${name}")`).join(" ");
  const parts = footprints.map(({ ref, pads = [], attr }) => {
    const padText = pads.map(([number, net]) => `(pad "${number}" thru_hole circle (at 0 0) (size 1 1) (drill 0.5) (layers "*.Cu") (net ${net} "${BOARD_NETS[net]}"))`);
    return `(footprint "Lib:X" (layer "F.Cu") (at 0 0) ${attr ? `(attr ${attr})` : ""} (property "Reference" "${ref}" (at 0 0 0) (layer "F.SilkS")) ${padText.join(" ")})`;
  });
  return parseBoard(`(kicad_pcb (version 20240108) (generator "pcbnew") ${nets} ${parts.join(" ")})`);
}

function netlist(nets: Record<string, string[]>): SchNetlist {
  const node = (refPin: string): NetNode => {
    const [ref = "", pin = ""] = refPin.split(":");
    return { ref, pin, pinType: "passive", unit: 1, sheet: "/r", symbol: ref };
  };
  return { nets: Object.entries(nets).map(([name, pins], id) => ({ id, name, nodes: pins.map(node), sheets: ["/r"] })), items: new Map() };
}

describe("buildCrossRef", () => {
  it("maps nets one to one through reference and pad number", () => {
    const x = buildCrossRef(
      netlist({ "/A": ["R1:1", "R2:1"], "/B": ["R1:2", "R2:2"] }),
      board([
        { ref: "R1", pads: [["1", 1], ["2", 2]] },
        { ref: "R2", pads: [["1", 1], ["2", 2]] },
      ]),
      ["R1", "R2"],
    );
    expect(x.schToPcb).toEqual([[1], [2]]);
    expect(x.pcbToSch).toEqual([[], [0], [1], [], []]);
    expect(x.pads.get("R2:2")).toBe(2);
    expect(x.issues).toEqual([]);
  });

  it("reports a schematic net spread over board nets, most shared pads first, pads without a net included", () => {
    const x = buildCrossRef(
      netlist({ "/A": ["R1:1", "R2:1", "R3:1", "R4:1"] }),
      board([
        { ref: "R1", pads: [["1", 1]] },
        { ref: "R2", pads: [["1", 1]] },
        { ref: "R3", pads: [["1", 3]] },
        { ref: "R4", pads: [["1", 0]] },
      ]),
      ["R1", "R2", "R3", "R4"],
    );
    expect(x.schToPcb[0]).toEqual([1, 0, 3]);
    expect(x.issues).toEqual([{ kind: "split", sch: 0, pcb: [1, 0, 3] }]);
  });

  it("reports a board net that joins several schematic nets", () => {
    const x = buildCrossRef(netlist({ "/A": ["R1:1"], "/B": ["R2:1"] }), board([{ ref: "R1", pads: [["1", 4]] }, { ref: "R2", pads: [["1", 4]] }]), ["R1", "R2"]);
    expect(x.pcbToSch[4]).toEqual([0, 1]);
    expect(x.issues).toEqual([{ kind: "merge", pcb: 4, sch: [0, 1] }]);
  });

  it("lists parts and pads missing on either side, but not board-only footprints", () => {
    const x = buildCrossRef(
      netlist({ "/A": ["R1:1", "R1:3", "R9:1"] }),
      board([{ ref: "R1", pads: [["1", 1]] }, { ref: "MH1" }, { ref: "LOGO1", attr: "board_only" }]),
      ["R1", "R9", "H1"],
    );
    expect(x.pads.get("R1:3")).toBe(-1);
    expect(x.issues).toEqual([
      { kind: "missing-pad", ref: "R1", pin: "3" },
      { kind: "missing-footprint", ref: "R9" },
      { kind: "missing-footprint", ref: "H1" },
      { kind: "extra-footprint", ref: "MH1" },
    ]);
  });
});
