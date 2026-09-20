/**
 * Reading a printed pin name as a canonical signal.
 *
 * Two datasheets for one part rarely print the same pin names. A 74LS373's
 * latch enable is "LE" in one book and "EN" in another; a Z80's supply is
 * "VCC" here and "+5V" there; an EPROM's data bus is "D0..D7" in the site's
 * catalogue and "Q0..Q7" on every vendor sheet in the corpus. Folding those
 * is what lets one pinout corroborate another.
 *
 * The fold is context-dependent, and that is the whole design. On a part with
 * a data bus, D0, Q0, O0 and I/O0 are one bidirectional bus. On a latch they
 * are not: a 74LS373 interleaves D and Q pins on the same package, so folding
 * them would make a datasheet with pins 2 and 3 transposed agree with the
 * correct one - silently, and on a section the caller then stamps as
 * corroborated. The '373, '374, '573, '574, '273 and '377 all have that shape.
 *
 * Active-low is recorded as `true` or "not stated", never as `false`: OCR
 * destroys overbars, so an unmarked name is a name whose polarity was lost,
 * not a name that is active high. Polarity that matters comes from the
 * corpus's own pins.active_level, not from the glyph.
 *
 * @module resources/catalog/lib/signalNames
 */

/**
 * Which pins mean what depends on the part.
 *
 * `bus` folds the data-bus spellings together - memory, CPUs, interface parts.
 * `gate` keeps D and Q apart - gates, latches, counters, decoders. Callers
 * take it from the corpus's canonical category class.
 */
export type SignalContext = "bus" | "gate";

export type SignalRole =
  | "ADDR"
  | "DATA"
  | "DATA_IN"
  | "DATA_OUT"
  | "INPUT"
  | "OUTPUT"
  | "VCC"
  | "GND"
  | "VPP"
  | "VBB"
  | "CE"
  | "CS"
  | "OE"
  | "WE"
  | "PGM"
  | "RAS"
  | "CAS"
  | "REFRESH"
  | "RD"
  | "WR"
  | "CLK"
  | "CLEAR"
  | "PRESET"
  | "EN"
  | "DIR"
  | "RESET"
  | "NC"
  | "OTHER";

export interface CanonicalSignal {
  role: SignalRole;
  /**
   * Digit runs in the order they appear, concatenated: A12 is 12, 1Y is 1,
   * and the '240's 1Y2 is 12 while 2Y1 is 21. Order matters - collecting the
   * digits into a set or sorting them would fold pin 16 onto pin 9.
   */
  index: number | null;
  /** true when the name is marked active-low; null when the name does not say */
  activeLow: true | null;
  /** The name with markers and punctuation stripped, uppercased */
  normalized: string;
  /** The letters, with the digits taken out: 1A and A1 both stem to A */
  stem: string;
}

/**
 * Names that carry digits as part of the spelling rather than as a bus index,
 * matched against the whole name before the digits are pulled out.
 */
const LITERAL: ReadonlyArray<[RegExp, SignalRole]> = [
  [/^(\+?5V|PLUS5V)$/, "VCC"],
  [/^0V$/, "GND"],
];

/** Role names that mean the same thing whatever the part is. */
const UNIVERSAL: ReadonlyArray<[RegExp, SignalRole]> = [
  [/^(VCC|VDD|VPLUS|VD)$/, "VCC"],
  [/^(GND|VSS|GROUND|VGND)$/, "GND"],
  [/^(NC|NOCONNECT|NOTCONNECTED|RESERVED)$/, "NC"],
  [/^(VPP|VPROG)$/, "VPP"],
  [/^(VBB|VGG|VEE)$/, "VBB"],
  [/^(CS|CHIPSELECT|SEL)$/, "CS"],
  [/^(WE|W|WRITE|WRITEENABLE)$/, "WE"],
  [/^(PGM|PROG|PD|PDPGM|POWERDOWNPROGRAM)$/, "PGM"],
  [/^(RAS|ROWADDRESSSTROBE)$/, "RAS"],
  [/^(CAS|COLUMNADDRESSSTROBE)$/, "CAS"],
  [/^(REFRESH|RFSH|REF)$/, "REFRESH"],
  [/^(RD|READ)$/, "RD"],
  [/^WR$/, "WR"],
  [/^(CLK|CP|PHI|CLOCK|SCLK|XTAL)$/, "CLK"],
  [/^(CLR|CLEAR|MR|MASTERRESET)$/, "CLEAR"],
  [/^(PRE|PR|PRESET|SD)$/, "PRESET"],
  [/^(EN|ENABLE|LE|STB|STROBE|LATCH|LATCHENABLE)$/, "EN"],
  [/^(DIR|TR)$/, "DIR"],
  [/^(RESET|RST)$/, "RESET"],
];

/**
 * A part with an address bus and a data bus: memory, CPUs, most interface
 * parts. D0, Q0, O0 and I/O0 are one bidirectional bus here.
 *
 * DIN and DOUT stay apart from it: on a 1-bit SRAM like the 2102 they are two
 * different pins, and folding them onto DATA would make them agree.
 */
const BUS_STEMS: ReadonlyArray<[RegExp, SignalRole]> = [
  [/^A$/, "ADDR"],
  [/^(D|Q|O|DQ|IO|DATA)$/, "DATA"],
  [/^DIN$/, "DATA_IN"],
  [/^DOUT$/, "DATA_OUT"],
  // JEDEC single letters: Fairchild and some Signetics sheets print a memory's
  // chip enable as E and its output enable as G.
  [/^(CE|CHIPENABLE|E)$/, "CE"],
  [/^(OE|OUTPUTENABLE|G)$/, "OE"],
];

/**
 * A gate, latch, counter or decoder. D and Q are two different pins here -
 * the '373, '374, '573, '574, '273 and '377 interleave them on one package,
 * so folding them would let a transposed datasheet corroborate a correct one.
 *
 * Bare letters are deliberately absent. A and B on a '245 transceiver are two
 * different buses that both read as "an input", and E and G mean enable on
 * some sheets and something else on others; leaving them OTHER means they
 * agree only with the same spelling, which costs a few folds and buys back
 * every false one.
 */
const GATE_STEMS: ReadonlyArray<[RegExp, SignalRole]> = [
  [/^(D|DIN|DATA)$/, "DATA_IN"],
  [/^(Q|DOUT)$/, "DATA_OUT"],
  [/^(Y|O|Z|OUT|OUTPUT)$/, "OUTPUT"],
  [/^(OE|OUTPUTENABLE)$/, "OE"],
  [/^(CE|CHIPENABLE)$/, "CE"],
];

/** Roles where a trailing digit numbers a duplicate rail, not a bus position. */
const UNINDEXED: ReadonlySet<SignalRole> = new Set<SignalRole>(["VCC", "GND", "VPP", "VBB", "NC"]);

/** µ in any spelling, and the marker characters OCR leaves behind. */
function stripMarkers(raw: string): { body: string; activeLow: true | null } {
  let s = raw.replace(/[µμΜ]/g, "U").replace(/[̅̄‾]/g, "").trim();
  let low = false;
  // Leading /, ~, !, \ and trailing #, * are the corpus's and the catalogue's
  // two spellings of an overbar. "_bar"/"_BAR" is a third, from vision reads.
  if (/^[/~!\\]/.test(s)) {
    low = true;
    s = s.replace(/^[/~!\\]+/, "");
  }
  if (/[#*]$/.test(s)) {
    low = true;
    s = s.replace(/[#*]+$/, "");
  }
  if (/_BAR$/i.test(s)) {
    low = true;
    s = s.replace(/_BAR$/i, "");
  }
  return { body: s.toUpperCase(), activeLow: low ? true : null };
}

/**
 * Read one printed pin name.
 *
 * Unrecognised names come back as OTHER with their normalized spelling, so two
 * pins the lexicon does not know still agree when they are printed the same -
 * an unknown name is not a wildcard.
 */
/**
 * Pin names repeat enormously - "VCC" and "GND" are on every part, "A0" on
 * most - and the substitution search reads every pin of every candidate at
 * every offset. Parsing is pure, so the answers cache.
 */
const CACHE = new Map<string, CanonicalSignal>();

export function canonicalSignal(raw: string, context: SignalContext): CanonicalSignal {
  const memo = `${context}\u0000${raw}`;
  const hit = CACHE.get(memo);
  if (hit) return hit;
  const parsed = parseSignal(raw, context);
  CACHE.set(memo, parsed);
  return parsed;
}

function parseSignal(raw: string, context: SignalContext): CanonicalSignal {
  const { body, activeLow } = stripMarkers(raw ?? "");

  // "I/O4" and "I/O" are a data bus; the slash is part of the name, not a pair
  // of alternatives. Handle before the slash is stripped as punctuation.
  const io = /^I\s*\/\s*O\s*(\d*)$/.exec(body);
  const normalized = io ? `IO${io[1]}` : body.replace(/[^A-Z0-9<>=+/]/g, "");

  // "R/W" is one signal; "OE/VPP" and "SH/LD" are one pin with two jobs and
  // stay OTHER, so they only ever agree with the same dual-purpose pin.
  if (/^R\s*\/\s*W$/.test(body)) {
    return { role: "WE", index: null, activeLow, normalized: "RW", stem: "RW" };
  }

  const digits = (normalized.match(/\d+/g) ?? []).join("");
  const index = digits === "" ? null : Number(digits);
  const stem = normalized.replace(/\d+/g, "");

  for (const [pattern, role] of LITERAL) {
    if (pattern.test(normalized)) return { role, index: null, activeLow, normalized, stem };
  }

  const table = context === "bus" ? [...UNIVERSAL, ...BUS_STEMS] : [...UNIVERSAL, ...GATE_STEMS];
  for (const [pattern, role] of table) {
    if (pattern.test(stem)) {
      return { role, index: UNINDEXED.has(role) ? null : index, activeLow, normalized, stem };
    }
  }
  return { role: "OTHER", index, activeLow, normalized, stem };
}

/**
 * Whether two pin names name the same signal.
 *
 * Roles must match and indices must match. An unrecognised name agrees only
 * with the same spelling. Polarity never blocks agreement: one side having a
 * marker the other lost is the normal case, not a disagreement.
 */
export function signalsAgree(a: CanonicalSignal, b: CanonicalSignal): boolean {
  if (a.normalized === b.normalized) return true;
  if (a.role !== b.role) return false;
  // An unrecognised name agrees when the letters and the digits are the same,
  // whichever order they were printed in: 1A and A1 are gate 1's input A. The
  // letters still have to match, so a '245's A0 and B0 stay two pins, and the
  // digits are compared in order, so the '240's 1Y2 and 2Y1 do too.
  if (a.role === "OTHER") return a.stem === b.stem && a.index === b.index;
  return a.index === b.index;
}

export type PinoutVerdict = "exact" | "notation" | "conflict";

/**
 * Compare two pinouts of the same package.
 *
 * `exact` means the names are literally the same; `notation` means every pin
 * agrees once the spellings are folded; `conflict` means at least one pin does
 * not, and no caller may treat that as corroboration.
 */
export function pinoutsAgree(
  a: readonly string[],
  b: readonly string[],
  context: SignalContext,
): PinoutVerdict {
  if (a.length !== b.length || a.length === 0) return "conflict";
  let exact = true;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) exact = false;
    if (!signalsAgree(canonicalSignal(a[i], context), canonicalSignal(b[i], context))) {
      return "conflict";
    }
  }
  return exact ? "exact" : "notation";
}
