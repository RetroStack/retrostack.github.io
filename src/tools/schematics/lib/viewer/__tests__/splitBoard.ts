/** A footprint whose pads sit on the given board nets: [pad number, net index, net name]. */
export const footprint = (ref: string, pads: [string, number, string][]) =>
  `(footprint "Lib:X" (layer "F.Cu") (uuid "fp-${ref}") (at 10 10)
    (property "Reference" "${ref}" (at 0 0 0) (layer "F.SilkS") (uuid "r-${ref}") (effects (font (size 1 1) (thickness 0.15))))
    ${pads.map(([pin, net, name], i) => `(pad "${pin}" thru_hole circle (at ${i * 2.54} 0) (size 1.6 1.6) (drill 0.8) (layers "*.Cu") (net ${net} "${name}") (uuid "p-${ref}-${pin}"))`).join("\n")})`;

/**
 * A board for the mini fixture that differs from its schematic: R21:1 sits on /D6, so the board
 * splits the schematic's /D0. J2:3, /D1 in the schematic, sits on GND, so the board's GND joins
 * two schematic nets. J2 has no pad 4, and H1 is only on the board.
 */
export const SPLIT_BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal))
  (net 0 "") (net 1 "/D0") (net 2 "/D6") (net 3 "GND")
  ${footprint("J2", [["1", 1, "/D0"], ["2", 0, ""], ["3", 3, "GND"]])}
  ${footprint("R11", [["1", 1, "/D0"], ["2", 3, "GND"]])}
  ${footprint("R21", [["1", 2, "/D6"], ["2", 3, "GND"]])}
  ${footprint("H1", [["1", 3, "GND"]])})`;

/** A board that agrees with the schematic about every pad it has: R11 alone, on /D0 and GND. */
export const AGREEING_BOARD = `(kicad_pcb (version 20240108) (generator "pcbnew") (paper "A4")
  (layers (0 "F.Cu" signal) (31 "B.Cu" signal))
  (net 0 "") (net 1 "/D0") (net 2 "GND")
  ${footprint("R11", [["1", 1, "/D0"], ["2", 2, "GND"]])})`;
