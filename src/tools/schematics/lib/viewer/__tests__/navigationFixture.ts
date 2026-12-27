import type { NetNode, SchNet, SchNetlist } from "@/tools/schematics/lib/kicad/connectivity/netlist";
import type { CrossRef } from "@/tools/schematics/lib/kicad/crossref/crossref";
import type { SheetInstance } from "@/tools/schematics/lib/kicad/schematic/sheetHierarchy";
import type { Device, DeviceIndex } from "@/tools/schematics/lib/viewer/devices";

const sheet = (path: string, name: string, page: string, parentPath?: string): SheetInstance => ({
  path,
  humanPath: name === "Root" ? "/" : `/${name}/`,
  name,
  file: `${name}.kicad_sch`,
  page,
  depth: path.split("/").length - 2,
  ...(parentPath !== undefined && { parentPath, sheetUuid: path.split("/").at(-1) }),
});

/** Page order: Root (1), Clock (2), Video (3), Video Latch (4) inside Video. */
export const INSTANCES: SheetInstance[] = [sheet("/R", "Root", "1"), sheet("/R/C", "Clock", "2", "/R"), sheet("/R/V", "Video", "3", "/R"), sheet("/R/V/L", "Video Latch", "4", "/R/V")];

const node = (ref: string, sheetPath: string): NetNode => ({ ref, pin: "1", pinType: "passive", unit: 1, sheet: sheetPath, symbol: ref });
const net = (id: number, name: string, sheets: string[], nodes: NetNode[]): SchNet => ({ id, name, nodes, sheets });

/** /CLK has one pin on the root and two in the Video Latch; /VID is drawn in Video without pins. */
export const NETLIST: SchNetlist = {
  nets: [
    net(0, "/CLK", ["/R", "/R/C", "/R/V/L"], [node("Z1", "/R"), node("Z2", "/R/V/L"), node("Z3", "/R/V/L")]),
    net(1, "/VID", ["/R/V"], []),
    net(2, "/X", ["/R/C", "/R/V"], [node("Z4", "/R/V"), node("Z5", "/R/C")]),
  ],
  items: new Map(),
};

/** Board nets 1, 2 and 3 carry schematic nets 0, 1 and 2. */
export const CROSSREF: CrossRef = { pads: new Map(), schToPcb: [[1], [2], [3]], pcbToSch: [[], [0], [1], [2]], issues: [] };

const device = (ref: string, ...sheets: string[]): Device => ({ ref, units: sheets.map((sheet, i) => ({ sheet, symbol: `${ref}-${i + 1}`, unit: i + 1 })), dnp: false, inBom: true, onBoard: true });

/** Z1 sits on the root; Z7 has one unit in the Video Latch and one in the Clock sheet. */
export const DEVICES: DeviceIndex = {
  byRef: new Map([device("Z1", "/R"), device("Z7", "/R/V/L", "/R/C")].map((d) => [d.ref, d])),
  refAt: (sheet, symbol) => (symbol.startsWith("Z") ? symbol.split("-")[0] : undefined),
};
