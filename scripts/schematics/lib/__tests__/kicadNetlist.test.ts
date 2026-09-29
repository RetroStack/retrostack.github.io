/** @jest-environment node */
import { formatGoldenNetlist, parseKicadNetlist } from "../kicadNetlist";

const NETLIST = `(export (version "E")
  (design (source "/tmp/x.kicad_sch") (date "2026-01-01") (tool "Eeschema 9.0.7"))
  (nets
    (net (code "1") (name "/~{RESET}") (class "Default")
      (node (ref "R3") (pin "1") (pintype "passive"))
      (node (ref "U1") (pin "3") (pinfunction "Y") (pintype "output")))
    (net (code "2") (name "unconnected-(R2-Pad2)") (class "Default")
      (node (ref "R2") (pin "2") (pintype "passive+no_connect")))))`;

describe("parseKicadNetlist", () => {
  it("keeps net names and nodes, dropping paths and dates", () => {
    expect(parseKicadNetlist(NETLIST)).toEqual({
      tool: "Eeschema 9.0.7",
      nets: [
        {
          name: "/~{RESET}",
          nodes: [
            { ref: "R3", pin: "1", pinType: "passive" },
            { ref: "U1", pin: "3", pinFunction: "Y", pinType: "output" },
          ],
        },
        { name: "unconnected-(R2-Pad2)", nodes: [{ ref: "R2", pin: "2", pinType: "passive+no_connect" }] },
      ],
    });
  });

  it("formats one net per line and round-trips through JSON", () => {
    const netlist = parseKicadNetlist(NETLIST);
    const text = formatGoldenNetlist(netlist);
    expect(text.split("\n").filter((line) => line.includes('"name"'))).toHaveLength(2);
    expect(JSON.parse(text)).toEqual(netlist);
  });
});
