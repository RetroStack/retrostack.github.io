/**
 * KiCad's own netlist of a project, reduced to what connectivity must
 * reproduce: the format of test-fixtures/schematics/kicad/goldens/<id>.json.
 * `npm run schematics:golden` writes it and the connectivity suites read it.
 */
export interface GoldenNode {
  ref: string;
  pin: string;
  pinFunction?: string;
  pinType: string;
}

export interface GoldenNet {
  name: string;
  nodes: GoldenNode[];
}

export interface GoldenNetlist {
  tool: string;
  nets: GoldenNet[];
}
