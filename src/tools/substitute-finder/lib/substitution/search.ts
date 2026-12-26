/**
 * What else fits this socket, and what has to change.
 *
 * Given the part that is in the board and a table of parts the datasheet
 * corpus documents, this works out which of them could stand in: straight
 * swaps, bigger ROMs whose extra address lines you ground, and parts that need
 * an adapter with a couple of cuts. It is the question the corpus was built to
 * answer - its README opens with "find a replacement EEPROM for a mask ROM,
 * rank the most similar part, judge whether something is a drop-in".
 *
 * The output is wiring instructions, so the rules err towards reporting work
 * rather than hiding it. A pin the search cannot account for is a rework, not
 * a rounding error.
 *
 * @module tools/substitute-finder/lib/substitution/search
 */
import { canonicalSignal, signalsAgree, type SignalContext } from "@/resources/catalog/lib/signalNames";
import type { ConsensusTier } from "@/resources/datasheets/lib/load";
import { offsetsFor, placePin } from "./geometry";

/** A part the search can consider, as the evidence layer stores it. */
export interface SubstitutionCandidate {
  /** The corpus part key */
  key: string;
  /** Display spelling */
  part: string;
  pinCount: number;
  /** Canonical pin names, index 0 = pin 1 */
  names: string[];
  category: string;
  categoryClass: string;
  description?: string;
  /** Corroborated function code, where the corpus has one */
  functionCode?: string;
  memDepth?: number;
  memWidthBits?: number;
  /** How the corpus's own sheets stand on this pinout */
  tier?: ConsensusTier;
  vendors?: string[];
}

export type FitOutcome =
  /** Same package, same pins, same function: pull one out, put the other in */
  | "drop-in"
  /** Fits as it stands, once some address lines are tied off */
  | "tie-off"
  /** Needs a carrier because the packages are different sizes */
  | "adapter"
  /** Fits, but some pins have to be cut and rerouted */
  | "rework";

export interface TieOff {
  /** Pin number on the candidate */
  pin: number;
  signal: string;
  /** Address lines go low; enables and programming supplies go high */
  to: "GND" | "VCC";
  why: string;
}

export interface Rework {
  /** Pin number on the socket, or null when the pin is not over the socket */
  socketPin: number | null;
  candidatePin: number | null;
  socketWants: string;
  candidateGives: string;
}

export interface Fit {
  candidate: SubstitutionCandidate;
  outcome: FitOutcome;
  /** Rows down from the top the smaller package sits */
  offset: number;
  /** How many socket pins the candidate drives correctly */
  matched: number;
  tieOffs: TieOff[];
  reworks: Rework[];
  /** Whether the two parts do the same job, not merely fit the same socket */
  sameFunction: boolean;
  /** Set when the candidate is bigger than the socket and needs a carrier */
  needsCarrier: boolean;
}

export interface Socket {
  part: string;
  pinCount: number;
  names: string[];
  category?: string;
  functionCode?: string;
  memDepth?: number;
  memWidthBits?: number;
}

/** Tie an unconnected candidate pin somewhere sensible, or admit we cannot. */
function tieOffFor(pin: number, name: string, context: SignalContext): TieOff | null {
  const signal = canonicalSignal(name, context);
  switch (signal.role) {
    case "ADDR":
      return { pin, signal: name, to: "GND", why: "selects the bottom of the part" };
    case "NC":
      return { pin, signal: name, to: "GND", why: "not connected inside the part" };
    case "PGM":
    case "VPP":
      return { pin, signal: name, to: "VCC", why: "holds the part out of programming mode" };
    default:
      return null;
  }
}

/**
 * Do the two parts do the same job?
 *
 * Pin-for-pin identity is not enough to answer this, and assuming it is, is
 * the single sharpest trap in the corpus: its largest group of identical
 * footprints holds 67 parts including a NAND, a NOR, an AND, an OR and an XOR,
 * because the canonical role layer flattens every gate pin to INPUT or OUTPUT.
 * A 74LS08 fits a 74LS00 socket perfectly and does the wrong thing.
 */
export function sameFunction(socket: Socket, candidate: SubstitutionCandidate): boolean {
  if (socket.functionCode && candidate.functionCode) return socket.functionCode === candidate.functionCode;
  if (socket.memDepth && candidate.memDepth) {
    // A larger memory is a legitimate stand-in for a smaller one; a narrower
    // one is not.
    return (
      candidate.memWidthBits === socket.memWidthBits &&
      (candidate.memDepth ?? 0) >= socket.memDepth &&
      socket.category === candidate.category
    );
  }
  // The category fallback is safe for memory and interface parts, where a
  // category names a function. It is not safe for logic: "gate" covers NAND,
  // NOR, AND, OR and XOR, and that is exactly the confusion the function code
  // exists to resolve.
  if (candidate.categoryClass === "logic") return false;
  if (socket.category && candidate.category) return socket.category === candidate.category;
  return false;
}

function contextFor(categoryClass: string): SignalContext {
  return categoryClass === "logic" ? "gate" : "bus";
}

/** Try one candidate at one offset. */
function fitAtOffset(socket: Socket, candidate: SubstitutionCandidate, offset: number): Fit {
  const context = contextFor(candidate.categoryClass);
  const ns = socket.pinCount;
  const nc = candidate.pinCount;
  const candidateIsLarger = nc >= ns;
  const small = Math.min(ns, nc);
  const large = Math.max(ns, nc);

  const tieOffs: TieOff[] = [];
  const reworks: Rework[] = [];
  let matched = 0;

  // socketPin -> candidatePin, for the band where the two overlap
  const pairs: Array<[number, number]> = [];
  const coveredCandidate = new Set<number>();
  const coveredSocket = new Set<number>();
  for (let pin = 1; pin <= small; pin++) {
    const placed = placePin(pin, small, large, offset);
    const socketPin = candidateIsLarger ? pin : placed;
    const candidatePin = candidateIsLarger ? placed : pin;
    pairs.push([socketPin, candidatePin]);
    coveredSocket.add(socketPin);
    coveredCandidate.add(candidatePin);
  }

  for (const [socketPin, candidatePin] of pairs) {
    const wants = socket.names[socketPin - 1] ?? "";
    const gives = candidate.names[candidatePin - 1] ?? "";
    const wantsSignal = canonicalSignal(wants, context);
    const givesSignal = canonicalSignal(gives, context);

    if (signalsAgree(wantsSignal, givesSignal)) {
      matched++;
      continue;
    }
    // The socket leaves this pin unconnected and the candidate wants an
    // address there - the 27128-in-a-2764-socket case. Tie it, do not call it
    // a match: an unconnected address line floats.
    if (wantsSignal.role === "NC" && givesSignal.role === "ADDR") {
      tieOffs.push({ pin: candidatePin, signal: gives, to: "GND", why: "the socket does not drive it" });
      continue;
    }
    if (givesSignal.role === "NC") {
      // The candidate has nothing on a pin the socket drives. Harmless when
      // the socket pin is also idle, a cut otherwise.
      if (wantsSignal.role === "NC") matched++;
      else reworks.push({ socketPin, candidatePin, socketWants: wants, candidateGives: gives });
      continue;
    }
    reworks.push({ socketPin, candidatePin, socketWants: wants, candidateGives: gives });
  }

  // Candidate pins hanging outside the socket: tie them off, or wire them.
  for (let pin = 1; pin <= nc; pin++) {
    if (coveredCandidate.has(pin) && candidateIsLarger) continue;
    if (!candidateIsLarger) continue;
    if (coveredCandidate.has(pin)) continue;
    const name = candidate.names[pin - 1] ?? "";
    const tie = tieOffFor(pin, name, context);
    if (tie) tieOffs.push(tie);
    else reworks.push({ socketPin: null, candidatePin: pin, socketWants: "", candidateGives: name });
  }

  // Socket pins the candidate does not reach.
  for (let pin = 1; pin <= ns; pin++) {
    if (coveredSocket.has(pin)) continue;
    const wants = socket.names[pin - 1] ?? "";
    if (canonicalSignal(wants, context).role === "NC") continue;
    reworks.push({ socketPin: pin, candidatePin: null, socketWants: wants, candidateGives: "" });
  }

  const needsCarrier = nc !== ns;
  let outcome: FitOutcome;
  if (reworks.length > 0) outcome = "rework";
  else if (needsCarrier) outcome = "adapter";
  else if (tieOffs.length > 0) outcome = "tie-off";
  else outcome = "drop-in";

  return {
    candidate,
    outcome,
    offset,
    matched,
    tieOffs,
    reworks,
    sameFunction: sameFunction(socket, candidate),
    needsCarrier,
  };
}

/** The best offset for one candidate, or null when it cannot sit in the socket. */
export function fitInto(socket: Socket, candidate: SubstitutionCandidate): Fit | null {
  const small = Math.min(socket.pinCount, candidate.pinCount);
  const large = Math.max(socket.pinCount, candidate.pinCount);
  const offsets = offsetsFor(small, large);
  if (offsets.length === 0) return null;

  let best: Fit | null = null;
  for (const offset of offsets) {
    const fit = fitAtOffset(socket, candidate, offset);
    if (!best || fit.reworks.length < best.reworks.length || (fit.reworks.length === best.reworks.length && fit.matched > best.matched)) {
      best = fit;
    }
  }
  return best;
}

export interface SearchOptions {
  /**
   * How many pins may need cutting before a candidate stops being a
   * substitution and starts being a different circuit.
   */
  maxReworks?: number;
  /** Include parts that fit the socket but do a different job */
  includeDifferentFunction?: boolean;
  limit?: number;
}

const ORDER: Record<FitOutcome, number> = { "drop-in": 0, "tie-off": 1, adapter: 2, rework: 3 };

/**
 * Rank every candidate that could stand in for the socket's part.
 *
 * Parts that do the same job first. A part that only fits needs no work at
 * all, so ranked by work alone it came out on top: an AND gate above every
 * real stand-in for a NAND, and ahead of them when the list is cut short.
 * Then bucketed by how much work each needs, then by how many pins land
 * correctly.
 */
export function findSubstitutes(
  socket: Socket,
  candidates: readonly SubstitutionCandidate[],
  options: SearchOptions = {},
): Fit[] {
  const maxReworks = options.maxReworks ?? 4;
  const fits: Fit[] = [];
  for (const candidate of candidates) {
    if (candidate.part === socket.part) continue;
    // Packages that cannot hold each other are most of the table, and cost
    // nothing to reject: both counts even, and the smaller inside the larger.
    const small = Math.min(socket.pinCount, candidate.pinCount);
    const large = Math.max(socket.pinCount, candidate.pinCount);
    if ((large - small) % 2 !== 0 || small === 0) continue;
    const fit = fitInto(socket, candidate);
    if (!fit) continue;
    if (fit.reworks.length > maxReworks) continue;
    if (!fit.sameFunction && !options.includeDifferentFunction) continue;
    fits.push(fit);
  }
  fits.sort(
    (a, b) =>
      Number(b.sameFunction) - Number(a.sameFunction) ||
      ORDER[a.outcome] - ORDER[b.outcome] ||
      a.reworks.length - b.reworks.length ||
      a.tieOffs.length - b.tieOffs.length ||
      b.matched - a.matched ||
      a.candidate.part.localeCompare(b.candidate.part),
  );
  return options.limit ? fits.slice(0, options.limit) : fits;
}
