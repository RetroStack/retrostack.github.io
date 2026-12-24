/**
 * Turning a fit into marks on the package.
 *
 * The search already says what has to happen to each pin; this puts those
 * statements onto pin numbers so the drawing can show them where they are,
 * rather than leaving the reader to count legs against a prose list.
 *
 * Everything is keyed on the *candidate's* pin numbering, because that is the
 * part someone is holding. That works because the search never returns a
 * candidate with fewer pins than the socket - an uncovered socket pin costs a
 * rework and the budget is four - so `Rework.candidatePin` is never null in
 * practice. It is still handled, and simply contributes no mark.
 *
 * @module tools/substitute-finder/lib/annotations
 */
import type { DipPinAnnotation } from "@/core/components/dip/DipPackageView";
import type { Fit } from "@/tools/substitute-finder/lib/substitution/search";

/**
 * Marks for one fit, or an empty map when the part drops straight in.
 *
 * A cut carries what the board has on that pin, which is the comparison the
 * drawing exists to make. A tie carries the rail it goes to. A pin hanging
 * past the socket carries no note - there is nothing on the board to compare
 * it against, which is precisely its problem.
 */
export function annotationsFor(fit: Fit): Map<number, DipPinAnnotation> {
  const marks = new Map<number, DipPinAnnotation>();

  for (const tie of fit.tieOffs) {
    marks.set(tie.pin, {
      mark: tie.to === "GND" ? "tie-gnd" : "tie-vcc",
      note: `${tie.to === "GND" ? "▼" : "▲"} ${tie.to}`,
    });
  }

  // A cut outranks a tie: if a pin is both, the iron comes out either way.
  for (const rework of fit.reworks) {
    if (rework.candidatePin === null) continue;
    marks.set(
      rework.candidatePin,
      rework.socketPin === null
        ? { mark: "outside" }
        : { mark: "cut", note: rework.socketWants || "nothing" },
    );
  }

  return marks;
}
